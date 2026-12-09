#!/bin/sh
# Constitution Principle III: category names/slugs must come from the database, never literals.
# The seed script is the only permitted place.
# Feature 003 added opinion, community, editorial and gallery. "editorial" is also the name of a
# query module and a cacheLife profile; those two exact forms are not category literals.
set -eu
pattern='["'"'"'`/](politics|business|policies|leadership|branding|opinion|community|editorial|gallery)["'"'"'`/]'
allowed='@/server/queries/editorial"|cacheLife\("editorial"\)'
matches=$(grep -rniE "$pattern" src/app src/components src/server/services --include='*.ts' --include='*.tsx' --include='*.mdx' --exclude='*.test.ts' --exclude='*.test.tsx' | grep -vE "$allowed" || true)
if [ -n "$matches" ]; then
  echo "$matches"
  echo "✖ Hardcoded category literal found (constitution Principle III)." >&2
  exit 1
fi
echo "✓ No hardcoded category literals."
