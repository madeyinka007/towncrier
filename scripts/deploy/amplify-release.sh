#!/bin/sh
# Releases one commit on an AWS Amplify branch and rolls back if /api/health does not pass
# (constitution v3 §13.4). Migrations have already run (deploy.yml step 1).
#
# Usage: amplify-release.sh <commit-sha> <amplify-branch>
# Needs: AMPLIFY_APP_ID, SITE_URL, AWS credentials (OIDC role) and the aws CLI.
# MOVE_BRANCH=1 force-moves the Git branch of the same name to the commit first (production:
# the `production` branch is deploy-only and always points at the released tag).
set -eu

SHA="$1"
BRANCH="$2"
: "${AMPLIFY_APP_ID:?AMPLIFY_APP_ID is required}"
: "${SITE_URL:?SITE_URL is required}"

# The version currently serving, for rollback. Empty on the first release.
PREVIOUS=$(curl -fsS --max-time 10 "$SITE_URL/api/health" 2>/dev/null | sed -n 's/.*"version":"\([0-9a-f]\{7,40\}\)".*/\1/p' || true)
echo "Serving before release: ${PREVIOUS:-none}"

move_branch() {
  if [ "${MOVE_BRANCH:-0}" = "1" ]; then
    git push --force origin "$1:refs/heads/$BRANCH"
  fi
}

# Starts an Amplify build of one commit and waits for it. Amplify switches traffic to the new
# build only when it succeeds, so a failed build leaves the previous version serving.
release() {
  move_branch "$1"
  JOB_ID=$(aws amplify start-job --app-id "$AMPLIFY_APP_ID" --branch-name "$BRANCH" \
    --job-type RELEASE --commit-id "$1" --commit-message "Release $1" \
    --query 'jobSummary.jobId' --output text)
  echo "Amplify job $JOB_ID building $1 on $BRANCH"
  for _ in $(seq 1 120); do
    STATUS=$(aws amplify get-job --app-id "$AMPLIFY_APP_ID" --branch-name "$BRANCH" \
      --job-id "$JOB_ID" --query 'job.summary.status' --output text)
    case "$STATUS" in
      SUCCEED) return 0 ;;
      FAILED | CANCELLED) echo "Amplify job $JOB_ID $STATUS" >&2; return 1 ;;
    esac
    sleep 15
  done
  echo "Amplify job $JOB_ID timed out" >&2
  return 1
}

# Healthy means status ok AND the expected commit is the one answering.
healthy() {
  for _ in $(seq 1 30); do
    BODY=$(curl -fsS --max-time 10 "$SITE_URL/api/health" 2>/dev/null || true)
    case "$BODY" in
      *'"status":"ok"'*"\"version\":\"$1\""* | *"\"version\":\"$1\""*'"status":"ok"'*) return 0 ;;
    esac
    sleep 10
  done
  return 1
}

if ! release "$SHA"; then
  echo "Build failed; ${PREVIOUS:-the previous version} keeps serving." >&2
  [ -n "$PREVIOUS" ] && move_branch "$PREVIOUS"
  exit 1
fi
if healthy "$SHA"; then
  echo "Health check passed; $BRANCH is serving $SHA."
  exit 0
fi

echo "Health check failed for $SHA." >&2
if [ -n "$PREVIOUS" ]; then
  echo "Rolling back to $PREVIOUS" >&2
  release "$PREVIOUS" && healthy "$PREVIOUS" && echo "Rollback healthy." >&2
fi
exit 1
