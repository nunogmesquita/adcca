#!/usr/bin/env bash
#
# adcca-watchdog — restart the backend container when it stops being healthy.
#
# `docker run --restart always` only covers a container that has *exited*. It does
# nothing for the more common failure: a wedged JVM that is still running and still
# holding port 8080, but no longer serving. The Dockerfile declares a HEALTHCHECK
# against /actuator/health; this script acts on its verdict.
#
# Invoked every minute by adcca-watchdog.timer (see the backend stack user-data).
# Deliberately boring: no state, no retries of its own, idempotent.
set -uo pipefail

CONTAINER="adcca-backend"

# Missing container: normally the refresh script is mid-deploy (it swaps containers).
# If no refresh is running, the backend is simply gone (e.g. the first-boot refresh
# failed), so run the refresh to bring it back rather than waiting for a human.
if ! docker inspect "$CONTAINER" >/dev/null 2>&1; then
  if pgrep -f adcca-refresh.sh >/dev/null; then
    exit 0
  fi
  echo "[adcca-watchdog] $CONTAINER is missing and no refresh is running, starting it"
  /usr/local/bin/adcca-refresh.sh
  exit $?
fi

STATUS=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$CONTAINER" 2>/dev/null || echo "none")

case "$STATUS" in
  unhealthy)
    echo "[adcca-watchdog] $CONTAINER is unhealthy, restarting"
    docker restart "$CONTAINER"
    ;;
  starting | healthy)
    # `starting` is the HEALTHCHECK start-period. Spring Boot needs ~30-60s to
    # come up, so never act on it or the watchdog would restart-loop every boot.
    exit 0
    ;;
  *)
    # `none` means the running image predates the HEALTHCHECK. Stay silent rather
    # than restarting a container we cannot actually assess.
    exit 0
    ;;
esac
