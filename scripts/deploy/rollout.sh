#!/bin/sh
# Rolls out one immutable image and rolls back if /api/health does not pass (constitution §13.4).
# Default target: a Docker host reached over SSH that runs the app as the `towncrier` container
# with its env file at /etc/towncrier/<environment>.env. Adapt ONLY this file for other hosts.
#
# Usage: rollout.sh <image:tag> <staging|production>
# Needs: DEPLOY_SSH_HOST (user@host), DEPLOY_SSH_KEY (private key), SITE_URL (public base URL).
set -eu

IMAGE="$1"
ENVIRONMENT="$2"
: "${DEPLOY_SSH_HOST:?DEPLOY_SSH_HOST is required}"
: "${DEPLOY_SSH_KEY:?DEPLOY_SSH_KEY is required}"
: "${SITE_URL:?SITE_URL is required}"

KEY_FILE=$(mktemp)
trap 'rm -f "$KEY_FILE"' EXIT
printf '%s\n' "$DEPLOY_SSH_KEY" > "$KEY_FILE"
chmod 600 "$KEY_FILE"
remote() { ssh -i "$KEY_FILE" -o StrictHostKeyChecking=accept-new "$DEPLOY_SSH_HOST" "$@"; }

PREVIOUS=$(remote "docker inspect --format '{{.Config.Image}}' towncrier 2>/dev/null || true")
echo "Previous image: ${PREVIOUS:-none}"

run_image() {
  remote "docker pull '$1' && docker rm -f towncrier >/dev/null 2>&1 || true; \
    docker run -d --name towncrier --restart unless-stopped \
      --env-file /etc/towncrier/$ENVIRONMENT.env -e GIT_SHA='${1##*:}' \
      -p 127.0.0.1:3000:3000 '$1'"
}

healthy() {
  for _ in $(seq 1 30); do
    if curl -fsS "$SITE_URL/api/health" | grep -q '"status":"ok"'; then return 0; fi
    sleep 2
  done
  return 1
}

echo "Deploying $IMAGE to $ENVIRONMENT"
run_image "$IMAGE"
if healthy; then
  echo "Health check passed; $ENVIRONMENT is serving $IMAGE."
  exit 0
fi

echo "Health check failed." >&2
if [ -n "$PREVIOUS" ]; then
  echo "Rolling back to $PREVIOUS" >&2
  run_image "$PREVIOUS"
  healthy && echo "Rollback healthy." >&2
fi
exit 1
