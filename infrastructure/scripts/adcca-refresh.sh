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

# Secrets go to the container through a root-only env file rather than `-e NAME=value`
# arguments, so they never appear on the docker client's command line (ps, shell history).
ENV_FILE=$(mktemp)
chmod 600 "$ENV_FILE"
trap 'rm -f "$ENV_FILE"' EXIT
printf 'DB_PASSWORD=%s\nAPP_OTP_JWT_SECRET=%s\n' "$DB_PASSWORD" "$OTP_JWT_SECRET" > "$ENV_FILE"

echo "[adcca-refresh] Logging in to ECR..."
aws ecr get-login-password --region "$REGION" | docker login --username AWS --password-stdin "$REPO"

echo "[adcca-refresh] Pulling image..."
docker pull "$REPO:$IMAGE_TAG"

echo "[adcca-refresh] Restarting container..."
docker rm -f adcca-backend 2>/dev/null || true
docker run -d --name adcca-backend --restart always -p 8080:8080 \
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
  -e COGNITO_REGION="$REGION" \
  -e APP_STORAGE_BUCKET_NAME="$STORAGE_BUCKET_NAME" \
  -e APP_STORAGE_REGION="$REGION" \
  -e APP_CORS_ALLOWED_ORIGINS="$CORS_ALLOWED_ORIGINS" \
  -e APP_EMAIL_SENDER="$EMAIL_SENDER" \
  -e APP_EMAIL_CONTACT_RECIPIENT="$EMAIL_CONTACT_RECIPIENT" \
  "$REPO:$IMAGE_TAG"

echo "[adcca-refresh] Done."
