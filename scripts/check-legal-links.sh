#!/usr/bin/env bash
# Pre-submission check for App Review 3.1.2: every legal link Apple or a user
# can reach must load. Checks the hosted policy and support pages, the URL the
# app ships with, and the Superwall paywall document devices actually download
# (editor state proves nothing; only the served document counts).
# Usage: EXPO_PUBLIC_SUPERWALL_IOS_KEY=pk_... scripts/check-legal-links.sh
# (defaults to the key in .env.local of the checkout it runs from)
set -uo pipefail
cd "$(dirname "$0")/.."
fail=0
ok()  { printf '  ok    %s\n' "$1"; }
bad() { printf '  FAIL  %s\n' "$1"; fail=1; }
status() { curl -s --max-time 20 -o /dev/null -w '%{http_code}' -L "$1"; }

app_url=$(sed -n "s/.*PRIVACY_POLICY_URL = '\(.*\)'.*/\1/p" constants/links.ts)
for u in "$app_url" https://idontvape.jakubmurcek.com/ https://www.apple.com/legal/internet-services/itunes/dev/stdeula/; do
  [ "$(status "$u")" = 200 ] && ok "$u" || bad "$u is not 200"
done

key=${EXPO_PUBLIC_SUPERWALL_IOS_KEY:-$(sed -n 's/^EXPO_PUBLIC_SUPERWALL_IOS_KEY=//p' .env.local 2>/dev/null | tr -d '"')}
if [ -z "$key" ]; then
  bad "no EXPO_PUBLIC_SUPERWALL_IOS_KEY, paywall not checked"
else
  doc_urls=$(curl -s "https://api.superwall.me/api/v1/static_config?pk=$key" -H "Authorization: Bearer $key" |
    python3 -c '
import json, sys
try:
    print("\n".join(p["url"] for p in json.load(sys.stdin).get("paywall_responses", []) if p.get("url")))
except Exception:
    pass')
  [ -n "$doc_urls" ] || bad "Superwall config returned no paywall"
  for d in $doc_urls; do
    # The document JSON-escapes slashes, sometimes twice (https:\\\\/...); unescape.
    doc=$(curl -sL --max-time 20 "$d" | sed 's#\\\\*/#/#g')
    links=$(printf '%s' "$doc" | grep -oE "https://[^\"\\\\ <>')]+" | grep -iE 'privacy|legal|terms|eula|jakubmurcek\.com|vercel\.app|github\.io|notion' | sort -u)
    [ -n "$links" ] || bad "paywall has no legal links"
    for l in $links; do
      [ "$(status "$l")" = 200 ] && ok "paywall link $l" || bad "paywall link $l is not 200"
    done
  done
fi
[ $fail = 0 ] && echo "All legal links load." || echo "Fix the FAIL lines before resubmitting."
exit $fail
