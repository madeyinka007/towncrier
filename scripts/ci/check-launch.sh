#!/usr/bin/env sh
# Production launch guard (feature 002 research.md R-33). Fails while the Terms of Use page is still
# the placeholder (SITE.termsDraft) or a contact address still uses the reserved .example domain.
# Runs only in the production deploy job; development and staging are unaffected.
set -eu
site="src/config/site.ts"
status=0
if grep -Eq '^[[:space:]]*termsDraft:[[:space:]]*true' "$site"; then
  echo "✖ Terms of Use are still the placeholder: replace src/app/terms/content.mdx with the reviewed text and set SITE.termsDraft to false."
  status=1
fi
if grep -Eq '@[a-z0-9.-]+\.example"' "$site"; then
  echo "✖ A contact email in $site still uses a placeholder .example address."
  status=1
fi
[ "$status" -eq 0 ] && echo "✓ Launch checks passed."
exit "$status"
