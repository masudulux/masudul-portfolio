#!/usr/bin/env bash
# Deploy hellomasudul.com to Cloudflare Pages.
#   tools/deploy.sh <branch>     e.g. "main" for production, anything else for a preview
#
# The private case study (/work/private/) is under NDA and is NOT in this public repo.
# Its files live in the project folder /mnt/project-files/dexter-private/site/work/private/
# and are copied into the upload here. The password gate is functions/work/private/_middleware.js
# (secret PRIVATE_CASE_PASSWORD in the Pages project). Wrangler only bundles ./functions from the
# directory it runs in, so always deploy with this script.
set -euo pipefail
BRANCH="${1:?usage: tools/deploy.sh <branch>}"
REPO="$(cd "$(dirname "$0")/.." && pwd)"
PRIVATE="${PRIVATE_CASE:-/mnt/project-files/dexter-private/site/work/private}"
OUT="$(mktemp -d)"
mkdir -p "$OUT/site"
git -C "$REPO" archive HEAD | tar -x -C "$OUT/site"
rm -rf "$OUT/site/tools" "$OUT/site/functions"
cp -r "$REPO/functions" "$OUT/functions"
if [ -d "$PRIVATE" ]; then cp -r "$PRIVATE" "$OUT/site/work/private"; else echo "WARN: $PRIVATE missing, /work/private/ will 404" >&2; fi
test -f "$OUT/functions/work/private/_middleware.js" || { echo "password gate missing, refusing to deploy" >&2; exit 1; }
cd "$OUT"
CLOUDFLARE_API_TOKEN="${CLOUDFLARE_API_TOKEN:-dummy}" CLOUDFLARE_ACCOUNT_ID="${CLOUDFLARE_ACCOUNT_ID:-dafa9e46db8f01770fff6e21f1648f09}" \
  npx -y wrangler@3 pages deploy site --project-name hellomasudul --branch "$BRANCH" --commit-dirty=true
echo "Check that https://<deploy>/work/private/ shows the password page (401) before sharing."
