#!/bin/sh
# Constitution Principle III: category names/slugs must come from the database, never literals.
# The seed script is the only permitted place.
set -eu
pattern='["'"'"'`/](politics|business|policies|leadership|branding)["'"'"'`/]'
if grep -rniE "$pattern" src/app src/components src/server/services --include='*.ts' --include='*.tsx' --include='*.mdx' --exclude='*.test.ts' --exclude='*.test.tsx'; then
  echo "✖ Hardcoded category literal found (constitution Principle III)." >&2
  exit 1
fi
echo "✓ No hardcoded category literals."
