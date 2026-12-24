const fs = require('fs')
// lopsided body with a curl (the last puff) and small feet; everything in a 390x300 scene
const lobes = [
  [118, 196, 44],
  [160, 150, 56],
  [222, 140, 42],
  [262, 176, 40],
  [284, 206, 26],
  [92, 216, 24],
]
const base =
  '<ellipse cx="196" cy="196" rx="82" ry="44"/><path d="M82 240 Q70 226 90 208 H290 Q318 222 300 240 Q250 246 190 243 Q130 247 82 240Z"/>'
const body = lobes.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('') + base
const curl = 'M172 104 C172 88 184 77 199 78 C212 80 212 95 201 95'
const face = (ink, sleep, ox = 0) =>
  sleep
    ? `<g fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"><path d="M${156 + ox} 186q9 8 18 1"/><path d="M${206 + ox} 184q9 8 18 0"/><path d="M${184 + ox} 203q6 4 11-1"/></g>`
    : `<g fill="${ink}"><ellipse cx="${166 + ox}" cy="184" rx="5" ry="7.5"/><ellipse cx="${214 + ox}" cy="181" rx="5" ry="7.5"/></g><path d="M${181 + ox} 201q10 9 19-2" fill="none" stroke="${ink}" stroke-width="4.5" stroke-linecap="round"/>`
const defs = `<defs>
<filter id="rough" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="6"/></filter>
<filter id="torn" x="-10%" y="-10%" width="120%" height="130%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="3" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" result="d"/><feDropShadow in="d" dx="1" dy="4" stdDeviation="2.5" flood-color="#020617" flood-opacity=".45"/></filter>
<filter id="paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" seed="2"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .9 .9 0 0 -.72"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="chalk" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".45" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3" result="d"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 6 0 0 -1.5" result="m"/><feComposite in="d" in2="m" operator="in"/></filter>
<filter id="grain" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0" result="n"/><feComposite in="SourceGraphic" in2="n" operator="arithmetic" k2="1" k3="1.6" k4="-1.35" result="s"/><feComponentTransfer in="s" result="t"><feFuncA type="linear" slope="7" intercept="0"/></feComponentTransfer><feFlood result="f"/><feComposite in="SourceGraphic" in2="t" operator="in" result="c"/><feComponentTransfer in="c"><feFuncA type="linear" slope="5"/></feComponentTransfer></filter>
<clipPath id="cb">${body}</clipPath>
<radialGradient id="shade" cx=".28" cy=".2" r=".95"><stop offset=".42" stop-opacity="0"/><stop offset="1" stop-opacity="1"/></radialGradient>
</defs>`
const star = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`
const stars = (c) =>
  `<g fill="${c}">${star(44, 96, 2.6) + star(330, 70, 3) + star(78, 46, 1.8) + star(300, 30, 1.6) + star(28, 160, 1.6) + star(358, 130, 1.8)}</g>`
const A = (n) => {
  const p = n
    ? {
        far: '#1B2F57',
        mid: '#24406B',
        rock: '#0F1D38',
        c: '#F1E9D8',
        c2: '#D8CFBE',
        ink: '#1A2440',
        moon: '#F6D98B',
      }
    : {
        far: '#3F7FB0',
        mid: '#5B9CC4',
        rock: '#234A5C',
        c: '#FFF9EC',
        c2: '#E9DEC9',
        ink: '#22304A',
        moon: '#FFC857',
      }
  return `<g filter="url(#torn)"><circle cx="326" cy="62" r="24" fill="${p.moon}"/></g>${n ? `<g filter="url(#torn)">${stars(p.moon)}</g>` : ''}
 <g filter="url(#torn)" fill="${p.far}"><path d="M-10 210 Q30 170 80 196 Q120 160 190 190 Q260 150 310 188 Q360 168 400 200 V320 H-10Z"/></g>
 <g filter="url(#torn)" fill="${p.mid}"><path d="M-10 246 Q50 214 110 236 Q200 214 290 234 Q350 214 400 240 V320 H-10Z"/></g>
 <g filter="url(#torn)" fill="${p.rock}"><path d="M40 320 L62 268 Q80 246 130 244 L262 242 Q322 244 336 270 L356 320Z"/></g>
 <g filter="url(#torn)" fill="${p.c2}"><circle cx="262" cy="176" r="42"/><circle cx="286" cy="206" r="28"/><circle cx="104" cy="204" r="36"/><path d="M80 240 Q70 214 100 206 H290 Q322 220 302 241Z"/></g>
 <g filter="url(#torn)" fill="${p.c}"><path d="${curl}" fill="none" stroke="${p.c}" stroke-width="13" stroke-linecap="round"/><circle cx="160" cy="152" r="57"/><circle cx="220" cy="150" r="43"/><circle cx="126" cy="202" r="40"/><ellipse cx="190" cy="196" rx="72" ry="42"/><path d="M92 240 Q84 220 110 206 H250 Q276 220 262 241 Q180 246 92 240Z"/></g>
 <circle cx="146" cy="202" r="8" fill="#F08A6B" opacity=".75"/><circle cx="234" cy="198" r="8" fill="#F08A6B" opacity=".75"/>${face(p.ink, n)}
 <g filter="url(#paper)" opacity=".2"><rect y="262" width="390" height="60" opacity="0"/><g>${body}</g></g>`
}
const B = (n) => {
  const p = n
    ? { l: '#F3EBDD', f: '#33508F', r: '#F3EBDD', moon: '#FFD166', c: '#F3EBDD', ink: '#14203F' }
    : { l: '#12305A', f: '#fff', moon: '#FFB627', c: '#FFFDF6', ink: '#12305A' }
  const out = `<g fill="none" stroke="${n ? p.f : p.l}" stroke-width="9">${body}</g>`
  return `<g filter="url(#chalk)"><circle cx="324" cy="60" r="21" fill="${p.moon}"/>${n ? stars(p.l) : `<g stroke="${p.moon}" stroke-width="5" stroke-linecap="round"><path d="M324 28v-9M351 41l7-7M356 62h9M297 41l-7-7M292 62h-9"/></g>`}</g>
 <g filter="url(#rough)"><g transform="translate(7 6)" fill="${n ? '#E8745A' : '#F4A28C'}">${body}</g><g fill="${p.c}">${body}</g><path d="${curl}" fill="none" stroke="${p.c}" stroke-width="9" stroke-linecap="round"/></g>
 <g filter="url(#chalk)" fill="none" stroke="${p.ink}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><path d="M88 238C62 228 66 198 90 196C76 160 106 146 118 152C116 112 160 82 194 104C222 88 258 104 260 138C292 136 308 160 300 184C326 194 322 232 298 239C240 246 150 242 88 238Z"/><path d="M120 214q-8-14 2-26M272 214q10-10 4-24M150 116q-10 6-12 16"/></g>
 <path d="${curl}" filter="url(#chalk)" fill="none" stroke="${n ? '#F3EBDD' : p.ink}" stroke-width="5" stroke-linecap="round"/>
 <g filter="url(#chalk)" stroke="${n ? p.l : p.ink}" fill="none" stroke-width="4.5" stroke-linecap="round"><path d="M34 262q160-18 322-2M60 278q40-6 74-4M176 282q60-6 110 0M20 292q30-4 50-2M306 292q30-4 60-1"/><path d="M150 243v14M156 257h-13M232 243v14M239 257h-13" stroke="${n ? p.l : p.ink}"/></g>
 ${face(p.ink, n)}`
}
const C = (n) => {
  const p = n
    ? {
        hill: '#0E2A3A',
        hill2: '#164052',
        c: '#F4E3C3',
        sh: '#3E5C86',
        moon: '#FFE3A0',
        ink: '#14233A',
        ch: '#E9785C',
      }
    : {
        hill: '#1F5E63',
        hill2: '#3E8C86',
        c: '#FFF6E3',
        sh: '#E9977A',
        moon: '#FFE08A',
        ink: '#1B2F45',
        ch: '#EF7D5B',
      }
  return `<circle cx="318" cy="66" r="27" fill="${p.moon}"/><circle cx="318" cy="66" r="62" fill="${p.moon}" fill-opacity=".22" filter="url(#grain)"/>${n ? stars(p.moon) : ''}
 <path d="M-10 236 Q70 176 160 226 Q270 170 400 224 V320 H-10Z" fill="${p.hill2}"/><path d="M-10 236 Q70 176 160 226 Q270 170 400 224 V320 H-10Z" fill="${p.hill}" fill-opacity=".45" filter="url(#grain)"/>
 <path d="M-10 262 Q190 218 400 260 V320 H-10Z" fill="${p.hill}"/>
 <path d="${curl}" fill="none" stroke="${p.c}" stroke-width="14" stroke-linecap="round"/>
 <g fill="${p.c}">${body}</g><path d="M150 240v12M236 240v12" stroke="${p.c}" stroke-width="13" stroke-linecap="round"/>
 <g clip-path="url(#cb)"><g filter="url(#grain)" color="${p.sh}"><path d="M60 250 V196 Q110 236 180 226 Q262 216 268 130 Q330 130 330 250Z" fill="${p.sh}" fill-opacity=".52"/><path d="M180 196 Q214 196 224 150 Q236 190 214 204Z" fill="${p.sh}" fill-opacity=".3"/></g></g>
 <circle cx="146" cy="203" r="10" fill="${p.ch}" fill-opacity=".5" filter="url(#grain)"/><circle cx="235" cy="199" r="10" fill="${p.ch}" fill-opacity=".5" filter="url(#grain)"/>${face(p.ink, n)}`
}
const UI = {
  A: {
    n: ['#13254A', '#0D1A36', '#1D3054', '#F6D98B', '#13254A'],
    d: ['#2F6D9E', '#235580', '#2B6290', '#FFC857', '#22304A'],
  },
  B: {
    n: ['#1D3570', '#152858', '#27427F', '#FFD166', '#14203F'],
    d: ['#2C6BD1', '#2258B4', '#3C78D8', '#FFB627', '#12305A'],
  },
  C: {
    n: ['#12304A', '#0C2236', '#1B3E57', '#FFD98A', '#14233A'],
    d: ['#2F7F9B', '#1C5C70', '#2A6F84', '#FFD77A', '#1B2F45'],
  },
}
const screen = (k, n) => {
  const [t, b, card, acc, ink] = UI[k][n ? 'n' : 'd']
  const bg = k == 'C' || k == 'A' ? `linear-gradient(${t},${b} 60%)` : t
  return `<div class="s" style="background:${bg}"><div class="k">I haven't vaped in</div><div class="n">17 days</div><svg viewBox="0 0 390 300" width="390" height="300">${{ A, B, C }[k](n)}</svg>
 <div class="m" >$85.18 not spent · 7 cravings beaten</div><div class="c" style="background:${card}"><small>Day 18</small><b>You're in for today.</b><div class="d">${'FSSMTWT'
   .split('')
   .map(
     (x, i) =>
       `<i><u style="background:${i == 3 || i == 6 ? 'transparent;box-shadow:inset 0 0 0 2px ' + acc : acc}"></u>${x}</i>`,
   )
   .join(
     '',
   )}</div></div><div class="b" style="background:${acc};color:${ink}">I'm craving</div></div>`
}
const html = (k) =>
  `<style>*{box-sizing:border-box}@font-face{font-family:R;src:url(file:///System/Library/Fonts/SFNSRounded.ttf);font-weight:100 900}body{margin:0;display:flex;width:780px;font-family:R;color:#fff}.s{width:390px;height:640px;text-align:center;padding-top:34px;position:relative;overflow:hidden}.k{font:600 17px R}.n{font:800 46px/54px R;margin-bottom:-26px}svg{display:block}.s>svg{-webkit-mask:linear-gradient(#000 82%,transparent)}.m{font:600 15px R;margin:14px 0}.c{margin:0 20px;border-radius:22px;padding:16px 20px;text-align:left}.c small{display:block;font:600 14px R;opacity:.85}.c b{font:700 20px R}.d{display:flex;justify-content:space-between;margin-top:12px}.d i{font:600 12px R;display:grid;gap:6px;justify-items:center}.d u{width:11px;height:11px;border-radius:9px}.b{margin:14px 20px;height:60px;border-radius:30px;font:800 19px/60px R}</style>${defs}`
for (const k of 'ABC')
  fs.writeFileSync(
    k + '.html',
    `<!doctype html><meta charset=utf8>${html(k).replace('<defs>', '<svg width="0" height="0" style="position:absolute"><defs>').replace('</defs>', '</defs></svg>')}${screen(k, false)}${screen(k, true)}`,
  )
