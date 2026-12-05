#!/usr/bin/env sh
# Constitution Principle VI "Verify" (v2.0.x): reader accounts may exist, but the schema must never
# store passwords, define roles or permissions, or link the anonymous tc_vid visitor id to an account.
set -eu
files="src/server/db/schema/*.ts drizzle/*.sql"
status=0
# shellcheck disable=SC2086
# Comment lines (//, *, --) are ignored so documentation may say "no passwords".
if grep -niE 'password' $files | grep -vE ':[0-9]+:[[:space:]]*(//|\*|/\*|--)' >/dev/null; then
  echo "✖ A password column or table appears in the schema or migrations:"
  # shellcheck disable=SC2086
  grep -niE 'password' $files | grep -vE ':[0-9]+:[[:space:]]*(//|\*|/\*|--)'
  status=1
fi
# shellcheck disable=SC2086
# Authors have a `role` job title; only role/permission TABLES or foreign keys are forbidden.
ROLE_PATTERN='(pgTable\(|CREATE TABLE )"(roles?|permissions?|user_roles?|account_roles?)"|(role_id|permission_id)'
# shellcheck disable=SC2086
if grep -niE "$ROLE_PATTERN" $files >/dev/null; then
  echo "✖ A role or permission table/column appears in the schema or migrations:"
  # shellcheck disable=SC2086
  grep -niE "$ROLE_PATTERN" $files
  status=1
fi
# A table holding both a visitor id and an account id would link tc_vid to an account.
for f in src/server/db/schema/*.ts; do
  if grep -q 'visitor_id' "$f" && grep -q 'account_id' "$f"; then
    echo "✖ $f has both visitor_id and account_id; tc_vid must never be linked to an account."
    status=1
  fi
done
[ "$status" -eq 0 ] && echo "✓ Principle VI schema check passed."
exit "$status"
