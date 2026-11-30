#!/usr/bin/env bash
# Builds and publishes the legal + support site as Cloudflare Workers static
# assets (worker `idontvape-legal`, https://idontvape.jakubmurcek.com, config
# wrangler.legal.jsonc). Auth: CLOUDFLARE_API_TOKEN from `secrets`, or
# `wrangler login`. Then run scripts/check-legal-links.sh.
set -euo pipefail
cd "$(dirname "$0")/.."
bash scripts/build-legal-page.sh
export CLOUDFLARE_ACCOUNT_ID=${CLOUDFLARE_ACCOUNT_ID:-eacf9e9729d93495d41ab23dc8b97eb6}
if [ -z "${CLOUDFLARE_API_TOKEN:-}" ] && command -v secrets >/dev/null; then
  CLOUDFLARE_API_TOKEN=$(secrets get CLOUDFLARE_API_TOKEN) && export CLOUDFLARE_API_TOKEN
fi
npx --yes wrangler@4.169.1 deploy --config wrangler.legal.jsonc
