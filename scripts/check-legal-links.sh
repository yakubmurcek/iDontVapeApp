#!/usr/bin/env bash
# Pre-submission check for App Review 3.1.2: every legal link Apple or a user
# can reach must load: the hosted policy and support pages, the URLs the app
# ships with (the paywall and Settings open the same ones), Apple's EULA. Also
# fails when the hosted policy is older than PRIVACY_POLICY.md.
# Usage: scripts/check-legal-links.sh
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

updated=$(sed -n 's/.*[Ll]ast updated:[* ]*\(.*[0-9]\).*/\1/p' PRIVACY_POLICY.md | head -1)
if [ -n "$updated" ] && curl -sL --max-time 20 "$app_url" | grep -qF "$updated"; then
  ok "hosted policy is the current one ($updated)"
else
  bad "hosted policy is not the current one ($updated): run scripts/deploy-legal-site.sh"
fi
[ $fail = 0 ] && echo "All legal links load." || echo "Fix the FAIL lines before resubmitting."
exit $fail
