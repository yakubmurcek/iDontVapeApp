#!/usr/bin/env bash
# Builds the app's legal and support site into public/ for the Cloudflare
# worker `idontvape-legal` (static assets, https://idontvape.jakubmurcek.com):
#   /          support page (docs/legal-site/support.html), the ASC support URL
#   /privacy   PRIVACY_POLICY.md rendered to HTML, the ASC privacy URL and the
#              link in Settings, the consent prompt and the Superwall paywalls
# PRIVACY_POLICY.md is the single source of truth for the policy.
# Publish: scripts/deploy-legal-site.sh. No web fonts or third-party requests.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf public
mkdir -p public

# The app's cloud, same shapes as the in-app character.
cloud() {
  cat <<SVG
<svg class="$1" viewBox="-10 -10 270 200" aria-hidden="true"><path d="M62 170c-30 0-50-20-50-46 0-24 18-42 42-45 4-34 32-60 68-60 30 0 55 18 65 44 4-1 7-1 11-1 28 0 46 22 46 50 0 32-22 58-56 58z" fill="#fff"/><path d="M62 170c-30 0-50-20-50-46 0-6 1-11 3-16 6 22 26 38 52 38h120c22 0 40-12 48-30 1 4 1 8 1 12 0 22-18 42-44 42z" fill="#DCEBFF"/><path d="M92 104q10-12 20 0M150 104q10-12 20 0" stroke="#13324F" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M118 122q13 12 26 0" stroke="#13324F" stroke-width="6" fill="none" stroke-linecap="round"/><ellipse cx="86" cy="124" rx="11" ry="7" fill="#FFB3B8"/><ellipse cx="176" cy="124" rx="11" ry="7" fill="#FFB3B8"/></svg>
SVG
}

# page <file> <title> <description> <active nav: support|privacy> ; body on stdin
page() {
  local file=$1 title=$2 desc=$3 active=$4 body
  body=$(cat)
  cat >"public/$file" <<HTML
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>$title</title>
<meta name="description" content="$desc">
<meta name="theme-color" content="#14233F">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%E2%98%81%EF%B8%8F%3C/text%3E%3C/svg%3E">
<style>
  :root { --bg:#0E182B; --ink:#EAF3FF; --soft:#B8C9E2; --mute:#8FA9C9; --line:rgba(255,255,255,.09);
          --card:rgba(255,255,255,.055); --link:#9CC9FF; --coral:#FF5B5F; --coral-d:#C2363C; }
  * { box-sizing:border-box; }
  html { background:var(--bg); }
  body { margin:0; min-height:100vh; color:var(--ink); overflow-wrap:anywhere;
         font:17px/1.65 ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
         background:
           radial-gradient(1.5px 1.5px at 12% 9%,#fff8,transparent),radial-gradient(1px 1px at 78% 6%,#fff9,transparent),
           radial-gradient(1.5px 1.5px at 90% 22%,#fff6,transparent),radial-gradient(1px 1px at 30% 26%,#fff6,transparent),
           radial-gradient(1px 1px at 60% 14%,#fff7,transparent),
           linear-gradient(180deg,#1B2F57 0,#14233F 520px,var(--bg) 1100px) no-repeat; }
  .wrap { max-width:720px; margin:0 auto; padding:0 20px; }
  header { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:18px 0 8px; }
  .brand { display:flex; align-items:center; gap:10px; color:var(--ink); text-decoration:none; font-weight:800; font-size:18px; }
  .brand svg { width:40px; height:30px; }
  nav { display:flex; gap:4px; }
  nav a { color:var(--soft); text-decoration:none; font-weight:700; font-size:15px; padding:7px 12px; border-radius:20px; }
  nav a[aria-current] { color:var(--ink); background:rgba(255,255,255,.09); }
  main { padding:16px 0 40px; }
  a { color:var(--link); text-underline-offset:3px; }
  h1, h2, h3 { line-height:1.25; color:#fff; font-weight:800; letter-spacing:-.2px; }
  h1 { font-size:34px; margin:.3em 0 .4em; }
  h2 { font-size:23px; margin:1.8em 0 .5em; }
  h3 { font-size:19px; margin:1.4em 0 .4em; }
  p, li { color:var(--soft); }
  b, strong { color:var(--ink); }
  ul, ol { padding-left:1.3em; } li { margin:.3em 0; }
  hr { border:0; border-top:1px solid var(--line); margin:2em 0; }
  table { width:100%; border-collapse:collapse; display:block; overflow-x:auto; font-size:15px; }
  th, td { text-align:left; padding:8px 10px; border-bottom:1px solid var(--line); color:var(--soft); vertical-align:top; }
  th { color:var(--ink); }
  code { font-size:.9em; background:rgba(255,255,255,.08); padding:1px 5px; border-radius:6px; }
  .hero { text-align:center; padding:8px 0 8px; }
  .hero .big { width:200px; height:150px; filter:drop-shadow(0 0 30px rgba(150,200,255,.35)); }
  .lead { font-size:19px; max-width:34em; margin:0 auto 26px; }
  .btn { display:inline-block; background:var(--coral); color:#fff; text-decoration:none; font-weight:800; font-size:19px;
         padding:16px 34px; border-radius:20px; box-shadow:0 5px 0 var(--coral-d); }
  .btn:active { transform:translateY(3px); box-shadow:0 2px 0 var(--coral-d); }
  .small { font-size:14px; color:var(--mute); margin-top:14px; }
  details { background:var(--card); border:1px solid var(--line); border-radius:18px; margin:10px 0; }
  summary { cursor:pointer; list-style:none; padding:16px 48px 16px 18px; font-weight:800; color:var(--ink); position:relative; }
  summary::-webkit-details-marker { display:none; }
  summary::after { content:""; position:absolute; right:20px; top:50%; width:9px; height:9px; margin-top:-7px;
                   border-right:2.5px solid var(--mute); border-bottom:2.5px solid var(--mute); transform:rotate(45deg); transition:transform .2s; }
  details[open] summary::after { transform:rotate(-135deg); margin-top:-2px; }
  details p { margin:0; padding:0 18px 18px; }
  .policy { background:var(--card); border:1px solid var(--line); border-radius:24px; padding:6px 22px 18px; }
  .policy > h1:first-child { margin-top:.6em; }
  footer { border-top:1px solid var(--line); padding:22px 0 40px; color:var(--mute); font-size:14px;
           display:flex; flex-wrap:wrap; gap:8px 18px; justify-content:space-between; }
  footer a { color:var(--mute); }
  @media (max-width:480px) { h1 { font-size:29px; } .policy { padding:2px 16px 12px; border-radius:20px; } }
</style>
</head>
<body>
<div class="wrap">
<header>
  <a class="brand" href="/">$(cloud mark)I Don't Vape</a>
  <nav><a href="/"$([ "$active" = support ] && echo ' aria-current="page"')>Support</a><a href="/privacy"$([ "$active" = privacy ] && echo ' aria-current="page"')>Privacy</a></nav>
</header>
<main>
$body
</main>
<footer>
  <span>I Don't Vape · made by Jakub Murcek</span>
  <span><a href="/privacy">Privacy policy</a> · <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/">Terms of use</a> · <a href="mailto:jakubmurcek@icloud.com">Contact</a></span>
</footer>
</div>
</body>
</html>
HTML
}

hero_cloud=$(cloud big)
sed "s#<!--CLOUD-->#$(printf '%s' "$hero_cloud" | sed 's/[#&]/\\&/g')#" docs/legal-site/support.html |
  page index.html "I Don't Vape: Support" "Help with I Don't Vape, the quit-vaping app: contact, subscriptions, privacy." support

{ echo '<article class="policy">'; npx --yes marked@15.0.12 --gfm -i PRIVACY_POLICY.md; echo '</article>'; } |
  page privacy.html "I Don't Vape: Privacy Policy" "What I Don't Vape stores, where it lives, and your choices." privacy

cat <<'BODY' | page 404.html "I Don't Vape: Page not found" "This page doesn't exist." none
<section class="hero"><h1>Nothing here</h1><p class="lead">This page doesn't exist. Try the <a href="/">support page</a> or the <a href="/privacy">privacy policy</a>.</p></section>
BODY

# Old links: /support (never existed) goes to the support page, /terms to Apple's EULA.
printf '/support / 301\n/terms https://www.apple.com/legal/internet-services/itunes/dev/stdeula/ 302\n' >public/_redirects
