#!/usr/bin/env bash
# Builds and publishes the legal + support site to the Cloudflare Pages project
# `idontvape` (https://idontvape.jakubmurcek.com). Needs `wrangler login` once on
# this machine (Pages scope is enough). Then run scripts/check-legal-links.sh.
set -euo pipefail
cd "$(dirname "$0")/.."
bash scripts/build-legal-page.sh
npx --yes wrangler@4 pages deploy public --project-name idontvape --branch main --commit-dirty=true
