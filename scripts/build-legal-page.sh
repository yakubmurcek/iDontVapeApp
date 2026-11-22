#!/usr/bin/env bash
# Builds the Vercel project `idontvape` (https://idontvape.vercel.app), which
# serves the app's legal and support pages:
#   /          support page (docs/idontvapeweb/index.html), the ASC support URL
#   /privacy   PRIVACY_POLICY.md rendered to HTML, the ASC privacy URL and the
#              link in Settings, the consent prompt and the Superwall paywall
# PRIVACY_POLICY.md is the single source of truth. Deploy: `vercel deploy --prod`.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf public
mkdir -p public/privacy
cp docs/idontvapeweb/index.html public/index.html
{
  cat <<'HEAD'
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>I Don't Vape: Privacy Policy</title>
<style>
  body { max-width: 720px; margin: 2rem auto; padding: 0 1rem;
         font: 17px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
         background: #fff; color: #1c1c1e; overflow-wrap: anywhere; }
  @media (prefers-color-scheme: dark) {
    body { background: #111; color: #eee; }
    a { color: #7ab8ff; }
  }
  h1, h2 { line-height: 1.25; }
</style>
</head>
<body>
HEAD
  npx --yes marked@15 --gfm -i PRIVACY_POLICY.md
  printf '<p><a href="/">Support</a></p>\n</body>\n</html>\n'
} > public/privacy/index.html
