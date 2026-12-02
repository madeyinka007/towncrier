#!/bin/sh
# Constitution Principle VII: dangerouslySetInnerHTML only in ArticleBody and JsonLd.
set -eu
hits=$(grep -rln "dangerouslySetInnerHTML" src --include='*.tsx' --include='*.ts' \
  | grep -v -E '(src/components/article/(ArticleBody|JsonLd)\.tsx|\.test\.tsx?)$' || true)
if [ -n "$hits" ]; then
  echo "✖ dangerouslySetInnerHTML outside approved components:" >&2
  echo "$hits" >&2
  exit 1
fi
echo "✓ dangerouslySetInnerHTML only in approved components."
