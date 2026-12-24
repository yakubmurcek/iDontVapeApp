# I Don't Vape — 30-Day Path to First $1,000 in Cash

> Goal: collect **$1,000 in actual cash within 30 days** (by 2026-07-13), from the
> app _or the business around it_. Optimized for cash collected, not installs,
> signups, or views.
>
> This document is deliberately blunt. It assumes nothing about the current plan
> being correct.

---

## 0. The single most important structural insight

**Do not try to make the first $1,000 through Apple/Google in-app purchases. The
plumbing fights you on every axis that matters for a 30-day cash goal.**

The current monetization is Superwall + RevenueCat IAP with a day-3 paywall. That
is the right _long-term_ engine and the wrong _30-day cash_ engine, because:

1. **The app may not even be live.** It is on TestFlight. App Store review for a
   health app that visually claims "your lungs are healing / damaged" invites a
   medical-claims rejection (Guideline 1.4.1 / 5.x). A single rejection burns
   3–10 days of your 30.
2. **Apple holds your money.** IAP revenue is paid out on Apple's schedule
   (monthly, ~30–45 day lag after the fiscal month). Cash you "earn" on day 20
   may not land in your bank within the 30-day window _at all_.
3. **Apple/Google take 15–30%.** You'd need ~$1,180–$1,430 of gross IAP to net
   $1,000.
4. **Slow cash even with a day-0 hard wall.** The onboarding hard paywall now
   charges immediately (no free trial, so no 3–10 day trial-conversion delay) —
   but Apple's payout lag (point 2) and the 15–30% cut (point 3) still push the
   _net, in-your-bank_ timing well past day 30 for anyone you acquire in weeks
   2–4. Faster than a trial model, still too slow for a 30-day cash goal.

**The fix: collect cash off-platform via Stripe, against a landing page, and
deliver the entitlement in-app later via a RevenueCat promo/redeem code or a
lifetime entitlement grant.** This is allowed for "consumable outside the app /
real-world service" framing, full-margin, instant cash, and zero App-Store-review
dependency. This one decision is what makes $1,000-in-30-days plausible instead of
near-impossible.

---

## 1. Brutally honest assessment

**How realistic is $1,000? Realistic but not the default outcome.** With a solo
founder grinding daily and the Stripe pre-sale + cohort model below, base-rate
probability is roughly **35–45%** (full reasoning in §7). The reason it isn't
70%+ is simple: you have **no proven audience yet**, and revenue in 30 days is
almost entirely a function of _how many warm humans you can put in front of an
offer_, not product quality.

**The three biggest obstacles, in order:**

1. **Distribution, not product.** The Bio-Twin is genuinely differentiated, but
   nobody is watching yet. Zero audience → zero revenue, regardless of how good
   the app is. ~80% of your 30-day risk lives here.
2. **The IAP/App-Store dependency** (see §0). Solvable by going off-platform.
3. **Trust friction on a brand-new health product.** Strangers don't wire money
   to an unknown pre-launch app. You overcome this with the founder story, a
   money-back guarantee, and a "founding member" frame — not with features.

**Assumptions that must be true for success:**

- The founder will personally do **2–4 hours/day** of unglamorous outreach
  (posting, DMing, replying) for 30 straight days. This is the #1 success factor.
- A **Stripe account (or Lemon Squeezy / Gumroad) can be live within 48 hours**
  and the founder can legally collect payment.
- You can ship a **one-page landing site with a buy button** in days 1–3 (the
  current `docs/legal-site/support.html` is a support page — it becomes the
  sales page).
- You are willing to **sell a lifetime deal and/or a coaching service** rather
  than protect long-term ARPU. For first cash, LTV optimization is the enemy.
- At least a **small budget exists** ($100–300) for one influencer micro-drop or
  a creative test. Not strictly required, but it roughly doubles the odds.

**Missing information that materially changes the plan** (please confirm):

| #   | Unknown                                                                                     | Why it changes the plan                                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Founder's **current audience** (TikTok followers, email list, Reddit account age/karma, IG) | If you already have 1k+ engaged followers or a 500-person list, $1,000 jumps to ~70% and the plan leads with that list. If truly zero, halve all probabilities and lead with manual DM outreach. |
| 2   | Is the app **live on the App Store**, or TestFlight-only?                                   | Determines whether _any_ IAP cash is even possible in-window, and whether buyers get instant access or a "founding member, access in N days" promise.                                            |
| 3   | **Budget** available (ads/influencers/tools)                                                | $0 → pure organic grind. $300 → add one micro-influencer drop. $1k → paid creative testing becomes viable.                                                                                       |
| 4   | **Payment/legal**: can you take card payments today? Business entity? Country?              | Stripe availability and tax/AppStore-policy framing differ by region. Determines Stripe vs. Lemon Squeezy/Gumroad (merchant-of-record handles tax/VAT for you).                                  |
| 5   | Founder's **weekly time budget**                                                            | The entire plan is labor, not capital. 30 min/day → abandon the $1k target, aim $300. 3 hr/day → $1k is live.                                                                                    |

---

## 2. Deep analysis (condensed, per the 10 required lenses)

1. **Product & stage.** Functionally rich pre-launch app (damage model, 17
   milestones, SOS, relapse flow, share card, paywall wired). The hero is the
   Bio-Twin visualization — a real, hard-to-copy moat. Stage risk: not yet
   monetizing, not yet distributed.
2. **Target market.** "The Visual Quitter," 18–32, ex-Juul/Elf-Bar, health-curious,
   screenshots everything, quits in pulses. US-centric, large (millions of young
   US vapers), reachable cheaply via TikTok/Reddit. Good for cheap organic reach;
   **bad for high price points** — this demographic is broke-ish and impulse-driven.
   That pushes you to low-ticket volume (lifetime $29–49) or service bundles.
3. **Value proposition.** "See yourself heal" — proof your body is recovering,
   visible daily. Emotionally strong, demo-able in 3 seconds (the whole point).
   This is your best asset for _cheap_ attention.
4. **Competitors.** Smoke Free, QuitNow, Quitter, Puffcount, Quit Vaping (various).
   All streak/money-saved/clinical. None has the Bio-Twin. You don't compete on
   features; you compete on the _visual_. Their existence proves willingness to
   pay (Smoke Free monetizes fine), which de-risks demand.
5. **Distribution channels (ranked by 30-day cash leverage):**
   - **A. Manual founder outreach / DMs** (Reddit, TikTok comments, Discord) —
     highest conversion, lowest reach, available day 1, free. _Start here._
   - **B. Founder TikTok/Reels** — highest _potential_ reach, unpredictable,
     compounding. The Bio-Twin demo is tailor-made for it.
   - **C. Reddit founder-story posts** (r/QuitVaping ~300k, r/stopsmoking ~120k,
     r/Vaping) — concentrated buyers, must be authentic, not spammy.
   - **D. Discord quit servers** — small, warm, admin-gated.
   - **E. Micro-influencer paid drops** — only with budget.
   - **F. Paid ads** — _do not use for first $1k._ Too slow to optimize, burns
     cash before you have a converting creative.
6. **Monetization opportunities (fastest cash first):**
   - Stripe **lifetime "Founder's Circle"** pre-sale (low-ticket, high-volume).
   - Paid **30-Day Quit Challenge cohort** (service attached — highest WTP).
   - 1:1 **founder quit-coaching** (a few high-ticket sales can carry the month).
   - IAP subscriptions (the _slow_ tail; counts but won't get you to $1k alone).
7. **Speed-to-revenue.** Stripe link + DM can produce a sale on **day 2–3**.
   Cohort can pre-sell before it's even built ("starts July 1, founding cohort").
   This is the entire reason to bypass IAP.
8. **Constraints.** Time (solo), budget (assume ~$0–300), audience (~0 proven),
   dev resources (1 builder). All point to **labor-intensive, low-capital,
   manual-sales** tactics, not "scale a funnel."
9. **Risks & assumptions.** Virality is not a plan (don't bank on a TikTok hit).
   Founder burnout by week 3. App-Store rejection if you depend on IAP. Refund
   risk on pre-sales (mitigated by guarantee + honest "founding member" framing).
   Reddit bans for self-promo (mitigated by being a genuine member first).
10. **Alternative business models that generate cash faster than SaaS subs:**
    - **Service-led (coaching/cohort)** — _recommended secondary engine._ People
      pay 5–10× more for accountability than for an app.
    - **Lifetime license pre-sale** — _recommended primary engine._ Trades future
      ARPU for cash now. Correct trade for this goal.
    - **"Build in public" sponsorship / affiliate** — too slow at your audience size.
    - **B2B/white-label of the Bio-Twin tech** — real long-term, far too slow for 30 days.
    - **Selling the founder-content itself** (e.g., a paid "how I quit" guide as a
      tripwire) — minor, optional add-on.

**Multi-perspective stress test:**

- **Founder:** "I want recurring SaaS revenue." → Wrong objective for _this month_.
  Optimize cash now; recurring is months 2–6.
- **Customer:** "Why pay a stranger's pre-launch app?" → Needs guarantee + story +
  founding-member status + a price low enough to be impulse ($29–49) or a service
  valuable enough to justify $59–99 (accountability).
- **Investor:** "Show me a repeatable channel, not a one-off." → For 30 days,
  ignore them. Repeatability is a month-2 question.
- **Salesperson:** "Who can I talk to _today_?" → Reddit/Discord/TikTok-comment
  quitters in active distress. Sell the outcome (quit + see proof), not the app.
- **Growth marketer:** "Where's the viral loop?" → The share card. Real, but it
  compounds _after_ you have users. Not a week-1 revenue driver.
- **Product manager:** "Is it ready?" → Ready _enough_. Shipping more features
  this month is a trap; it produces $0. Sell what exists.

---

## 3. Revenue scenarios (with the math)

Assumptions used: Stripe fee ~2.9% + $0.30; you sell mostly off-platform so you
keep ~97%. "Lifetime" = founding price $39. "Cohort/coaching" = service at $59–149.
Landing-page conversion rates are deliberately conservative for a cold,
pre-launch health offer.

### Conservative — target ~$500 (the floor you should treat as non-negotiable)

| Lever                           | Units | Price | Gross     |
| ------------------------------- | ----- | ----- | --------- |
| Lifetime pre-sales              | 8     | $39   | $312      |
| Cohort seats (30-day challenge) | 3     | $59   | $177      |
| **Total**                       |       |       | **~$489** |

- Customers required: ~11 paying humans.
- Conversion math: at a **1.0%** landing-page purchase rate, you need ~1,100
  visitors across 30 days — i.e., ~37/day. Achievable from Reddit posts + TikTok
  - DMs _without_ any viral moment.
- This is the "founder grinds, nothing goes viral" world. **You should expect at
  least this.**

### Expected — target ~$1,000 (the goal)

| Lever                       | Units | Price | Gross                     |
| --------------------------- | ----- | ----- | ------------------------- |
| Lifetime pre-sales          | 16    | $39   | $624                      |
| Cohort seats                | 6     | $59   | $354                      |
| 1 coaching/"founder" upsell | 1     | $149  | $149                      |
| **Total**                   |       |       | **~$1,127** (≈$1,095 net) |

- Customers required: ~23 paying humans over 30 days (≈0.8/day).
- Traffic math: at **1.2%** purchase conversion → ~1,900 visitors (~63/day).
  This needs **one modestly-performing TikTok** (a single 30–80k-view video
  sending a few hundred clicks) **OR** ~3 strong Reddit posts **OR** sustained
  daily DM outreach. No single miracle required — a _portfolio_ of small wins.
- This is the realistic target if the founder executes daily for 30 days.

### Aggressive — target ~$2,000+ (needs one channel to pop)

| Lever                                  | Units | Price | Gross       |
| -------------------------------------- | ----- | ----- | ----------- |
| Lifetime pre-sales                     | 30    | $39   | $1,170      |
| Cohort seats (raise price after fills) | 10    | $79   | $790        |
| Coaching                               | 2     | $149  | $298        |
| **Total**                              |       |       | **~$2,258** |

- Customers required: ~42 paying humans (~1.4/day).
- Traffic math: needs **one TikTok to clear ~150k–300k views** (sending
  1,500–4,000 clicks at ~1% buy) _or_ a budget-backed micro-influencer drop that
  lands. This is the "got lucky once + executed" world. Possible, not plannable.

**Sensitivity:** revenue ≈ _traffic × conversion × price_. You control price (set
it) and conversion (guarantee, story, founding frame). **Traffic is the swing
variable and the one you can't fully control** — which is exactly why the plan
front-loads the channels with the _least_ variance (manual DMs, Reddit) and
treats TikTok virality as upside, not the base case.

---

## 4. Recommended strategy (the one bet)

**Run a founder-led, off-platform "Founding Member" launch: a $39 Lifetime deal +
a paid 30-Day Quit Challenge cohort ($59), sold via a Stripe link on a one-page
site, driven primarily by manual Reddit/Discord/DM outreach and founder TikTok,
with IAP switched off as the primary cash path for this 30-day window.**

**Why this beats every alternative:**

- **vs. pure IAP subscriptions:** removes App-Store-review risk, the 15–30% cut,
  and the payout lag. (The hard wall already removed the old trial delay, but the
  cut and payout lag remain.) Converts day-1 effort into day-2
  cash. (See §0 — this is decisive.)
- **vs. waiting to "finish the product":** the product is already sellable; more
  features this month produce $0 and consume your only scarce resource (time).
- **vs. paid ads first:** ads need a proven converting creative and days of
  optimization; you'd spend your budget _before_ learning what converts. Organic
  founder content _is_ your free creative lab.
- **vs. lifetime-only:** the **cohort/service** is what gets you over the line.
  People pay 2–5× more for _accountability + a person_ than for software. 6 cohort
  seats ≈ 9 lifetime sales of effort for similar cash, and the buyers are easier
  to find (they're actively asking for help in r/QuitVaping _today_).
- **vs. coaching-only:** coaching doesn't scale past a few sales and is hard to
  sell cold from zero reputation; lifetime gives you volume and social proof
  ("47 founding members") that _feeds_ the cohort and coaching sales.

The two engines reinforce each other: the **lifetime pre-sale** creates volume,
social proof, and testimonials; the **cohort** creates high-margin cash and
case-study quit stories that become your best TikTok/Reddit content, which drives
more lifetime sales. It's a loop you can run by hand in 30 days.

---

## 5. 30-day execution plan (week by week)

Daily non-negotiable from day 1: **founder posts ≥1 piece of content and sends
≥10 genuine outreach messages, every single day.** Track only one KPI religiously:
**dollars collected.**

### Week 1 (Days 1–7) — Stand up the cash machine. Target: first $100–200.

**Deliverables:**

- Day 1–2: Stripe (or Lemon Squeezy/Gumroad for auto-VAT) live; two products:
  `Lifetime Founding Member — $39` and `30-Day Quit Challenge — $59`. Add a
  30-day money-back guarantee to both (kills purchase fear, refund rate on
  genuine quit-buyers is low).
- Day 1–3: Convert `docs/legal-site/support.html` into a **sales page**: hero =
  a 10-second Bio-Twin scan screen-recording (GIF/video), headline **"See
  yourself heal,"** the founder story, the two buy buttons, guarantee, and a
  "first 100 founding members" counter. Ship it on a real domain.
- Day 2: Record a 30-second screen capture of the Bio-Twin scan + milestone tick.
  This single asset powers every channel.
- Day 3–7: Reddit warm-up + first founder post (template in §6). Open a small
  Discord/Telegram "Founding Members" room. Begin daily DMs.

**Daily priorities:** post content → 10 DMs → reply to every comment → check
Stripe. **KPIs:** landing visitors, add-to-cart, **$ collected.** **Revenue
target: $100–200** (the hardest dollars; they prove the offer converts).

### Week 2 (Days 8–14) — Pour traffic on the proven offer. Target: cumulative $400–500.

- Publish **5–7 TikToks/Reels** (formats in §6). Double down on whichever angle
  gets the best 3-second hold.
- 2–3 more Reddit posts in different subs; one Discord pinned-message deal
  (free lifetime to an admin in exchange for a pin — cheap reach).
- **Pre-sell the cohort hard:** "Founding cohort starts [date], 10 seats, $59,
  closes when full." Scarcity is real and ethical here (you can only coach so many).
- If budget exists: book **one** micro-influencer (10k–60k ex-vaper creator) for a
  single Bio-Twin video, flat fee $150–300.

**KPIs:** cohort seats sold, lifetime sales, content view→click rate. **Revenue
target: cumulative ~$400–500.**

### Week 3 (Days 15–21) — Run the cohort + manufacture social proof. Target: cumulative $700–800.

- **Run the cohort live** (group chat, daily check-in, weekly call). This is now
  your testimonial factory. Capture quit stories and Bio-Twin before/after shots
  _with permission_.
- Turn early members into content: "Member day 7 vs day 1 Bio-Twin." Real proof
  converts far better than founder claims.
- Raise the lifetime price to **$49** once you cross ~20 founding members
  ("founding 100 price ending"). Higher price + scarcity lifts both conversion
  urgency and per-unit cash.
- Introduce a **1:1 coaching upsell ($149)** to your most engaged members/DMs.

**KPIs:** testimonials captured, repeat-share rate, $ collected. **Revenue
target: cumulative ~$700–800.**

### Week 4 (Days 22–30) — Close the gap + harvest. Target: cross $1,000.

- "Founding member window closes [day 30]" — genuine deadline, final push across
  every channel. Deadlines collect the fence-sitters.
- DM every person who clicked but didn't buy (Stripe/landing analytics): a direct,
  personal "anything holding you back?" recovers a meaningful slice.
- Open the **next cohort** for pre-sale (cash now, deliver in month 2).
- Post your strongest case study; if one TikTok popped, put $50–100 behind it as
  a _spark_ (only now that you know it converts).

**KPIs:** **cumulative cash ≥ $1,000.** Refund rate < 10%. Pipeline for month 2.

---

## 6. Customer acquisition plan (with exact copy)

**Positioning line (use everywhere):** _"I'm a vaper who got scared, so I built an
app that shows you your lungs and heart healing in real time as you quit. See
yourself heal."_

### Outreach — Reddit (highest-certainty channel)

Be a real member for 2–3 days first (comment helpfully, no links). Then post.

> **Title:** I got chest pains at 24 from vaping, freaked out, and built an app
> that shows your organs healing as you quit. Giving founding access away cheap.
>
> **Body:** Two years on Elf Bars. Started getting chest tightness and couldn't
> tell if it was anxiety or damage — vaping feels "cleaner" so the harm is
> invisible. So I built the thing I wanted: a sci-fi "Bio-Twin" of your lungs,
> heart and blood vessels that visibly repairs in real time based on how long
> you've been off, using real NHS/NIH recovery timelines. [10s clip]. It's
> pre-launch — I'm letting the first founding members in for $39 lifetime (and
> running a small paid 30-day quit cohort) to fund finishing it. Not for everyone,
> but if seeing the damage _un-happen_ would help you, comment or DM. AMA about
> the build or the science.

Rules: reply to **every** comment, link only when asked or in profile, never
copy-paste the same post across subs the same day.

### Outreach — direct DM (highest conversion, lowest reach)

To people posting "day 3 no vape, struggling" type content:

> Hey — saw your post, day 3 is the worst of it (nicotine fully clears around
> 72h, then it eases). I built a quit app that literally shows your lungs/heart
> healing as the hours pass — built it for my own quit. Want a founding lifetime
> code? Happy to just give you one if it helps you get through this week. No catch.

Give some away free to seed testimonials; sell to the warmer ones. Free codes
that produce a quit story are worth more than $39.

### Content strategy — TikTok/Reels (5–7/week)

Rotate these, all Bio-Twin in first 1.5s:

1. **The reveal:** "This is what my lungs look like 3 days off vapes." Scan → metrics tick.
2. **Day 1 vs Day 30** side-by-side organ shots.
3. **Craving in real time:** film the urge → open SOS → breathe → scan.
4. **"Why I built it"** — the chest-pain story, raw, no music, 30s.
5. **Comment replies:** "is the science real?" → show the citation layer.

CTA is soft: "link in bio for founding access." Saves > likes for this; a >2%
save rate means it's landing.

### Communities & partnerships

- Discord/Telegram quit servers: offer admins **free lifetime** for a pinned
  message. Cheapest qualified reach you'll find.
- 3–5 health/biohacking micro-creators: send free access, ask nothing — the
  visual sometimes earns an organic post. Free shot.

### Direct sales / cohort

The cohort is sold by hand in DMs and Reddit replies, not a funnel: _"I'm running
a 10-person 30-day quit challenge starting [date] — daily check-ins, a private
group, weekly call with me, and the app. $59, money-back if you relapse and feel
it didn't help. 3 seats left."_ Accountability is the product; the app is the
proof layer.

### Paid acquisition

Only after an organic creative proves it converts. Then $50–100 behind the
_proven_ video, not cold. Never lead the first $1k with paid.

---

## 7. Fastest revenue opportunities (ranked by 30-day cash probability)

| Rank | Play                                                    | Speed           | Effort    | Cash potential   | Notes                                                                            |
| ---- | ------------------------------------------------------- | --------------- | --------- | ---------------- | -------------------------------------------------------------------------------- |
| 1    | **Lifetime "Founding Member" pre-sale (Stripe, $39)**   | Days            | Med       | $300–1,200       | Primary volume engine. Bypasses Apple entirely.                                  |
| 2    | **Paid 30-Day Quit Challenge cohort ($59)**             | Days (pre-sell) | High      | $180–800         | Highest WTP; buyers are _actively asking_ in r/QuitVaping now.                   |
| 3    | **1:1 founder quit-coaching ($149)**                    | Days            | High/sale | $150–450         | A few sales carry a big chunk; hard to sell cold without proof.                  |
| 4    | **Free codes → testimonials → social proof**            | Days            | Med       | Indirect         | Multiplies 1–3; not direct cash but the conversion accelerant.                   |
| 5    | **Tripwire "How I quit + the science" mini-guide ($9)** | Days            | Low       | $50–200          | Optional low-friction first sale; warms buyers for lifetime.                     |
| 6    | **IAP subscriptions (existing)**                        | Weeks           | Done      | $0–300 in-window | Real but slow; the tail, not the engine. Keep it on for organic App-Store finds. |
| 7    | **Micro-influencer paid drop**                          | 1–2 wks         | Low       | Variable         | Only with budget; one good drop can spike lifetime sales.                        |
| 8    | **B2B / white-label Bio-Twin**                          | Months          | High      | —                | Out of scope for 30 days. Note it for later.                                     |

**Unconventional accelerants:** (a) _Pay-what-you-want with a $39 anchor_ for the
first 50 — some pay more, removes price objection, generates volume + a few
overpayers. (b) _"Sponsor a quitter"_ — sell a $39 lifetime that also gifts a free
code to someone who can't pay; doubles the feel-good and the share-ability.
(c) _Public scoreboard_ of founding-member count to manufacture momentum.

---

## 8. Reality check — probabilities, reasoned numerically

Base case assumes: solo founder doing 2–4 hrs/day for 30 days, ~$0–300 budget,
**a small-to-zero starting audience**, Stripe live by day 3, lifetime+cohort
offers as designed.

| Outcome      | Probability | Reasoning                                                                                                                                                                                                                                                                                                                                                                               |
| ------------ | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **≥ $500**   | **~60%**    | Needs ~11 buyers / ~37 visitors/day at 1% conversion. Reachable by manual DMs + 2–3 Reddit posts + cohort, with **zero** viral dependency. The main failure mode is the founder not executing daily, not the market.                                                                                                                                                                    |
| **≥ $1,000** | **~40%**    | Needs ~23 buyers / ~63 visitors/day. Requires a _portfolio_ of small wins: steady DMs **plus** one modest TikTok (30–80k views) **or** 3 strong Reddit posts **plus** the cohort filling ~6 seats. No miracle, but every link must hold for 30 days. Conditional on real daily execution, this rises toward ~55%; with a genuinely zero audience and zero budget, it falls toward ~25%. |
| **≥ $2,000** | **~17%**    | Needs ~42 buyers / one channel to _pop_ (a 150k+ view TikTok) or a micro-influencer drop that lands. Plannable effort gets you to the doorstep; crossing it needs a stroke of distribution luck you can't manufacture on command.                                                                                                                                                       |

**What moves these numbers most (in order):** (1) the founder's existing audience —
if non-trivial, add +15–20 pts to the $1k line; (2) daily execution consistency
for the full 30 days; (3) having _any_ budget for one influencer drop; (4)
shipping the Stripe page in days, not weeks. Notably, **product features are not
on this list** — building more does not move the revenue number this month.

**The honest bottom line:** $500 is likely, $1,000 is a genuine coin-flip that you
tilt in your favor with grind and the off-platform offer, and $2,000 needs luck.
The biggest risk to all three is not the market or the product — it's 30
consecutive days of unglamorous founder selling. Treat _dollars collected_ as the
only metric, ignore downloads and views except as leading indicators, and ship
the Stripe page this week.
