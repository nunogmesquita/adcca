#!/bin/bash
# ADCCA backend refresh script.
#
# Single source of truth for how the backend container is run. Used both at
# first boot (from EC2 user-data) and by the CD pipeline (via SSM SendCommand)
# to roll out a new image with zero drift between the two paths.
#
# The __UPPER_SNAKE__ tokens below are substituted at synth time by
# backend-stack.ts with the corresponding CloudFormation values. The image tag
# is read from SSM at RUNTIME so a deploy that only pushes a new image and
# updates the SSM parameter can refresh the running container without a
# CloudFormation update.
set -euo pipefail

REGION="__REGION__"
REPO="__REPO_URI__"
IMAGE_TAG_PARAM="__IMAGE_TAG_PARAM__"
DB_SECRET_ID="__DB_SECRET_ID__"
APP_SECRET_ID="__APP_SECRET_ID__"
LOG_GROUP="__LOG_GROUP__"
DB_URL="__DB_URL__"
COGNITO_USER_POOL_ID="__COGNITO_USER_POOL_ID__"
COGNITO_CLIENT_ID="__COGNITO_CLIENT_ID__"
STORAGE_BUCKET_NAME="__STORAGE_BUCKET_NAME__"
CORS_ALLOWED_ORIGINS="__CORS_ALLOWED_ORIGINS__"
EMAIL_SENDER="__EMAIL_SENDER__"
EMAIL_CONTACT_RECIPIENT="__EMAIL_CONTACT_RECIPIENT__"

echo "[adcca-refresh] Resolving image tag from SSM..."
IMAGE_TAG=$(aws ssm get-parameter --name "$IMAGE_TAG_PARAM" --region "$REGION" --query Parameter.Value --output text)
echo "[adcca-refresh] Image tag: $IMAGE_TAG"

echo "[adcca-refresh] Fetching secrets..."
DB_SECRET=$(aws secretsmanager get-secret-value --secret-id "$DB_SECRET_ID" --region "$REGION" --query SecretString --output text)
# jq -e: fail (and abort under set -e) instead of passing the literal "null" on a malformed secret.
DB_USERNAME=$(echo "$DB_SECRET" | jq -er .username)
DB_PASSWORD=$(echo "$DB_SECRET" | jq -er .password)
APP_SECRET=$(aws secretsmanager get-secret-value --secret-id "$APP_SECRET_ID" --region "$REGION" --query SecretString --output text)
OTP_JWT_SECRET=$(echo "$APP_SECRET" | jq -er .otpJwtSecret)

# ifthenpay keys and the enabled switch: every parameter under /adcca/ifthenpay becomes
# APP_IFTHENPAY_<NAME> (mb-key -> APP_IFTHENPAY_MB_KEY). Missing parameters leave the
# integration disabled, so the refresh works before the keys exist.
echo "[adcca-refresh] Fetching ifthenpay parameters..."
IFTHENPAY_ENV=$(aws ssm get-parameters-by-path --path /adcca/ifthenpay --with-decryption --region "$REGION" \
  --query 'Parameters[].[Name,Value]' --output json \
  | jq -r '.[] | [(.[0] | split("/") | last | ascii_upcase | gsub("-"; "_")), .[1]] | select(.[0] | test("^[A-Z_]+$")) | select(.[1] | test("^[^\n\r]+$")) | "APP_IFTHENPAY_\(.[0])=\(.[1])"')

# Where the admin bell's notifications are emailed (Configurações > Notificações). Without the
# parameter the backend falls back to info@adcca.pt.
NOTIFICATION_EMAIL=$(aws ssm get-parameter --name /adcca/notification-email --region "$REGION" \
  --query Parameter.Value --output text 2>/dev/null || true)

# Secrets go to the container through a root-only env file rather than `-e NAME=value`
# arguments, so they never appear on the docker client's command line (ps, shell history).
ENV_FILE=$(mktemp)
chmod 600 "$ENV_FILE"
trap 'rm -f "$ENV_FILE"' EXIT
printf 'DB_PASSWORD=%s\nAPP_OTP_JWT_SECRET=%s\n' "$DB_PASSWORD" "$OTP_JWT_SECRET" > "$ENV_FILE"
[ -z "$IFTHENPAY_ENV" ] || printf '%s\n' "$IFTHENPAY_ENV" >> "$ENV_FILE"
case "$NOTIFICATION_EMAIL" in
  *@*) printf 'APP_EMAIL_NOTIFICATION_RECIPIENT=%s\n' "$NOTIFICATION_EMAIL" >> "$ENV_FILE" ;;
esac

echo "[adcca-refresh] Logging in to ECR..."
aws ecr get-login-password --region "$REGION" | docker login --username AWS --password-stdin "$REPO"

echo "[adcca-refresh] Pulling image..."
docker pull "$REPO:$IMAGE_TAG"

echo "[adcca-refresh] Replacing container..."
# Keep the running container (stopped) until the new one has started, so a failed
# `docker run` (bad option, missing image) can put the previous version back instead of
# leaving no backend at all.
docker rm -f adcca-backend-previous 2>/dev/null || true
if docker inspect adcca-backend >/dev/null 2>&1; then
  docker stop adcca-backend >/dev/null
  docker rename adcca-backend adcca-backend-previous
fi

# -p 127.0.0.1:...: only Caddy (on the host network) reaches the app; the port is not
# exposed on the instance's public interface even if the security group ever opened it.
# The app needs no system privileges and writes only to /tmp, so it gets nothing more: a break-in
# finds a read-only disk. The memory limit leaves the rest of the machine about 450 MB (it uses 250),
# and the Java heap is a share of it (MaxRAMPercentage in backend/Dockerfile): change both together.
# e2e/docker-compose.e2e.yml sets the same limits, so the browser tests run under them.
if ! docker run -d --name adcca-backend --restart always -p 127.0.0.1:8080:8080 \
  --cap-drop ALL --security-opt no-new-privileges \
  --read-only --tmpfs /tmp:rw,noexec,nosuid,nodev,size=64m,mode=1777 \
  --memory 1400m --memory-swap 1400m --pids-limit 512 \
  --log-driver=awslogs \
  --log-opt awslogs-region="$REGION" \
  --log-opt awslogs-group="$LOG_GROUP" \
  --log-opt awslogs-stream=backend \
  --log-opt awslogs-multiline-pattern='^\{"ts"' \
  -e SPRING_PROFILES_ACTIVE=prod \
  -e DB_URL="$DB_URL" \
  -e DB_USERNAME="$DB_USERNAME" \
  --env-file "$ENV_FILE" \
  -e COGNITO_USER_POOL_ID="$COGNITO_USER_POOL_ID" \
  -e COGNITO_CLIENT_ID="$COGNITO_CLIENT_ID" \
  -e COGNITO_REGION="$REGION" \
  -e APP_STORAGE_BUCKET_NAME="$STORAGE_BUCKET_NAME" \
  -e APP_STORAGE_REGION="$REGION" \
  -e APP_CORS_ALLOWED_ORIGINS="$CORS_ALLOWED_ORIGINS" \
  -e APP_EMAIL_SENDER="$EMAIL_SENDER" \
  -e APP_EMAIL_CONTACT_RECIPIENT="$EMAIL_CONTACT_RECIPIENT" \
  "$REPO:$IMAGE_TAG"; then
  echo "[adcca-refresh] New container failed to start; restoring the previous one" >&2
  docker rm -f adcca-backend 2>/dev/null || true
  if docker inspect adcca-backend-previous >/dev/null 2>&1; then
    docker rename adcca-backend-previous adcca-backend
    docker start adcca-backend
  fi
  exit 1
fi
docker rm adcca-backend-previous 2>/dev/null || true

# Old images otherwise accumulate on the 20 GB root volume with every deploy. Images in
# use (backend, Caddy) are kept; anything else can be pulled again from ECR.
docker image prune -af >/dev/null || true

echo "[adcca-refresh] Done."
