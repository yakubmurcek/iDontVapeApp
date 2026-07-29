# I Don't Vape — 30-Day Execution Playbook (Refined)

> **Window:** July 4 → August 3, 2026. **Goal:** ≥ $1,000 cash collected.
> **This doc supersedes nothing — it reconciles and operationalizes:**
> `docs/30-day-revenue-strategy.md` (the why), `docs/market-research-and-gtm-plan.md`
> (the market numbers), `docs/POSITIONING_AND_MARKETING.md` (decided positioning),
> `docs/feature-ideas-2026-06.md` (parked unless listed below).
>
> Format: checklists you can execute. If a task isn't a checkbox here, it does
> not happen this month.

---

## 0. What's decided, what's changed, what's still unknown

**Decided (don't re-litigate):**

- Name: **"I Don't Vape"** is the product; **"Bio-Twin"** is the feature noun.
  Subtitle: **"Quit Vaping — Bio-Twin Recovery."**
- Positioning line: _"A vaper who got hurt built a way to see your body heal —
  because he needed to see his own."_
- The moat is the Bio-Twin visualization + the founder story. Everything sold
  this month is one of those two things, packaged.

**Changed since the strategy doc:**

- The June GTM plan's 18-day App-Store-led window (deadline June 30) has passed.
  Its market research and pricing table remain valid; its schedule does not.
- Milestone share card is **built and wired** (`MilestoneCelebration` →
  `MilestoneShareCard` → `utils/shareCard.ts`). ✅
- Dashboard "Share my progress" is still **text-only**
  (`handleShare` in `app/(main)/index.tsx`). ❌ — fixed in Build Sprint below.
- Analytics/Superwall tracking audit landed — you can now actually measure
  paywall conversion. ✅

**Still unknown (each has a branch in the plan — nothing blocks on them):**

| Unknown          | Branch A                                                        | Branch B                                                                                                       |
| ---------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| App Store status | **Live/approved** → IAP is engine #2, buyers get instant access | **Not submitted/in review** → submit Day 1–2; sell off-platform only; buyers get TestFlight + founding promise |
| Budget           | **$0** → skip Day 15 influencer drop                            | **$150–300** → one micro-creator drop Day 15                                                                   |
| Audience         | **~0** → plan as written                                        | **>1k engaged anywhere** → Day 4 announcement goes to them first; expect 2× conversion                         |

---

## 1. The two-engine revenue model (unified)

**Engine 1 — Off-platform Founding Offer (cash this month).** Stripe/Lemon
Squeezy checkout on your own page. No Apple cut, no payout lag, no review risk.
This is where $1,000 comes from.

**Engine 2 — App Store IAP (compounding tail).** Superwall paywall as already
built, at the GTM doc's launch pricing. Whatever it makes in-window is bonus;
its real job is anchoring and month 2+.

### The offer stack (prices reconciled across docs)

| Offer                            | Price      | Where                      | Role                                                                          |
| -------------------------------- | ---------- | -------------------------- | ----------------------------------------------------------------------------- |
| Monthly                          | $4.99      | In-app IAP                 | Undercut category ($6.99–20/mo); impulse tier                                 |
| Yearly                           | $29.99     | In-app IAP                 | Volume tier; half the $59.99 category median                                  |
| Lifetime                         | **$99.99** | In-app IAP                 | **The anchor.** Its job is to make $39 look like theft                        |
| **Founding Lifetime**            | **$39**    | **Stripe, first 100 only** | **Primary cash engine.** Honest discount: "lifetime will be $99.99 at launch" |
| **30-Day Quit Challenge cohort** | **$59**    | Stripe, 10 seats           | Highest-margin cash; accountability is the product, app is the proof layer    |
| Founder 1:1 coaching             | $149       | Stripe, by DM only         | 2–3 sales carry a big chunk; sell only to hot leads                           |

The in-app $99.99 lifetime is what makes the $39 founding price _credible
rather than cheap_ — it's the same entitlement with a real, visible anchor.

### Entitlement delivery for off-platform buyers (pick by App Store status)

1. **App live:** generate **App Store Offer Codes** (App Store Connect → your
   lifetime IAP → offer codes, 100% off). Email the code post-purchase
   (automate later; manually for the first 50 — it's minutes/day and each email
   is a founder touchpoint that produces testimonials).
2. **TestFlight only:** buyer gets (a) TestFlight invite same day, (b) written
   founding promise: lifetime unlock code at launch + name in a "Founding 100"
   list in-app. Say exactly this on the sales page — honesty converts here.
3. Do **not** build a backend/redemption system this month. Manual delivery at
   ≤100 customers is a feature, not a gap.

---

## 2. Build Sprint — the ONLY product work allowed this month (Days 1–7)

Rule: every item below exists to sell. Anything else from
`feature-ideas-2026-06.md` is parked until August.

- [ ] **B1 — Dashboard share → visual card** (~1 day). Rewire `handleShare` in
      `app/(main)/index.tsx` to capture the Bio-Twin + stats via the existing
      `utils/shareCard.ts` path instead of `Share.share({message})`. Every
      user share is a free ad; text shares are wasted impressions.
- [ ] **B2 — Sales page** (~2 days). Replace `docs/idontvapeweb/index.html`
      support page with a single-scroll sales page, deployed on the real domain: 1. Autoplaying 10s Bio-Twin scan clip (screen recording, no sound needed) 2. H1: **"See yourself heal."** Sub: the decided positioning line 3. Founder story block, 120 words, first person, chest-pain story 4. Two buy buttons (Founding Lifetime $39 / Quit Challenge $59) with the
      $99.99 anchor shown struck through 5. 30-day money-back guarantee line 6. "Founding member \_\_ / 100" counter (update manually daily — it's real) 7. Citations strip: "Recovery timeline based on NHS/NIH data" → links
- [ ] **B3 — Checkout** (~half day). Lemon Squeezy (merchant of record —
      handles VAT/sales tax, right call for EU founder) or Stripe Payment
      Links. Two products, receipts on, redirect to a thank-you page that
      says exactly what happens next and asks one question: _"What made you
      buy?"_ (this line is your future ad copy).
- [ ] **B4 — ASO lock** (~half day, only if app not yet submitted/live).
      Apply decided metadata: name "I Don't Vape", subtitle "Quit Vaping —
      Bio-Twin Recovery", keyword field + 5 screenshots + 15s preview per the
      positioning doc §6. Submit. **If already in review/live, skip.**
- [ ] **B5 — Content asset bank** (~1 day). Record once, reuse all month:
      30s Bio-Twin scan capture; day-1-vs-day-N organ comparison; SOS flow
      capture; 10 phone-camera founder clips shot in one afternoon.

**Hard stop:** if any build item threatens to slip past Day 7, ship it broken-
but-working or cut it. Days 8–30 are selling days, not building days.

---

## 3. The daily operating system (Days 4–30, non-negotiable)

**90 minutes minimum, same time every day:**

1. **Post 1 piece of content** (TikTok/Reels primary; formats below)
2. **Send 10 outreach DMs/replies** to people actively struggling (r/QuitVaping
   new posts, TikTok comments under vape content, Discord quit servers)
3. **Reply to every comment** on your own content
4. **Update the scoreboard** (one spreadsheet: date, visitors, DMs sent,
   replies, sales, $ collected, founding counter)
5. **DM every non-buyer who clicked checkout** (visible in Lemon Squeezy/
   Stripe): _"Hey — saw you checked out the founding deal but didn't grab it.
   Anything holding you back? Genuine question, I'm the builder."_ Expect to
   recover 1 in 5.

The single tracked metric is **$ collected**. Views, followers, installs are
diagnostics, not goals.

---

## 4. Week-by-week

### Week 1 (Jul 4–10) — Build the machine, open the doors. Target: first $150.

- Days 1–3: Build Sprint B1–B5. Set up Lemon Squeezy Day 1 (approval can take
  24–48h — do it before the page is done).
- Day 3: Soft open — send the page to 10 people you know who vape/quit. Ask for
  brutal feedback AND the sale. First 2–3 sales come from warm contacts; that's
  normal and fine, they count.
- Day 4: Reddit warm-up starts (comment helpfully in r/QuitVaping, zero links).
  Daily operating system begins.
- Day 5–6: First founder TikToks (formats 1 + 4 below). First Discord server
  joined and participated in.
- Day 7: **Checkpoint 1** (see §7).

### Week 2 (Jul 11–17) — Pour traffic on it. Target: cumulative $450.

- Day 8: Reddit post #1 in r/QuitVaping (copy in §5). Reply to everything
  within 15 min for the first 3 hours — Reddit's algorithm rewards it.
- Days 8–14: 5–7 TikToks. Kill formats with <200 avg views after 3 tries;
  double down on best 3-second hold rate.
- Day 10: Open cohort pre-sale: "Founding cohort starts July 21. 10 seats. $59.
  Closes when full." Post it in your own content + pinned Discord messages.
- Day 12: Reddit post #2, different sub (r/stopsmoking angle: "vaping counts").
- Day 15: **If budget:** one micro-creator drop ($150–300, 10k–60k ex-vaper
  creator, single Bio-Twin scan video, flat fee, script provided by you).
- Day 14: **Checkpoint 2.**

### Week 3 (Jul 18–24) — Run the cohort, harvest proof. Target: cumulative $750.

- Day 21: Cohort starts (Telegram/Discord group, daily check-in prompt at 9am,
  one 30-min group call weekly). This is 30 min/day of founder time and it
  manufactures your two scarcest assets: testimonials and before/after
  Bio-Twin screenshots (get written permission).
- Days 18–24: Content shifts to member proof: "Founding member, day 5 —
  here's her Bio-Twin." Proof outconverts founder claims ~2:1.
- Day 20: Raise Founding Lifetime to **$49** once ≥20 members ("founding price
  steps up as the list fills" — announce it a day before; the announcement
  itself is a sales spike).
- Day 22: Offer $149 coaching to the 5 hottest DM threads. Script in §5.
- Day 21: **Checkpoint 3.**

### Week 4 (Jul 25–Aug 3) — Close. Target: cross $1,000.

- Day 25: Announce the deadline: "Founding window closes Aug 3, price goes to
  $99.99 at launch." Deadlines collect fence-sitters; this one is true.
- Days 25–30: Daily countdown content. Re-DM every warm thread from the month
  with the deadline. Post the strongest case study everywhere.
- Day 27: Open **Cohort #2 pre-sale for August** (cash lands in-window,
  delivery next month).
- Day 28: If one TikTok clearly outperformed AND you have budget left, put
  $50–100 of Spark Ads behind it — only now, never earlier.
- Aug 3: Close the window. Publicly. (Trust compounds: people watch whether
  your deadlines are real. This is also what makes the next launch work.)

---

## 5. Copy bank (aligned to decided positioning — use verbatim, then iterate)

**Reddit post #1 — r/QuitVaping**

> **Title:** I got chest pains at [age] from vaping, and the scariest part was
> that I couldn't see the damage. So I built an app that shows it — and shows
> it healing.
>
> Two years on disposables. Chest tightness I couldn't explain, and vaping
> feels "clean" so the harm stays invisible — that invisibility is exactly what
> kept me relapsing. So I built the thing I needed: a Bio-Twin — a live 3D
> wireframe of your lungs, heart and blood vessels that visibly repairs as your
> quit progresses, on real NHS/NIH recovery timelines. Every stat is tappable
> to its source. And if you slip, it doesn't reset you to zero and shame you —
> it shows the damage honestly, then resumes healing. [10s clip]
> It's pre-launch. I'm letting in founding members cheap to fund finishing it.
> Not selling hard — if watching the damage _un-happen_ would help you the way
> it helped me, it's in my profile. AMA about the science or the build.

**DM to someone struggling (day 2–4 of their quit):**

> Hey — saw your post. Day 3 is the physical peak (nicotine fully clears ~72h,
> then it genuinely eases). I'm a vaper who built an app that shows your lungs
> and heart healing hour by hour — built it during my own quit because I needed
> to _see_ it. Want a founding code? Happy to just send you one if it helps you
> through this week. No catch.

(Give ~1 in 3 away free. A free user who posts their Bio-Twin is worth more
than $39.)

**Cohort pitch (DM/comment reply):**

> I'm running a 10-person quit challenge starting July 21 — daily check-ins,
> private group, weekly call with me, plus lifetime access to the app so you
> can watch your recovery the whole way. $59, full refund if you finish the 30
> days and feel it didn't help. [N] seats left.

**Coaching upsell (only to hot threads):**

> You've been at this seriously for a couple weeks — want to do it 1:1 instead?
> I take a handful of people per month: personal quit plan around your triggers,
> daily text access to me, weekly call. $149 for the month. If that's out of
> range, the $59 group challenge gets you 80% of it.

**TikTok formats (rotate; Bio-Twin on screen within 1.5s, always):**

1. _The reveal_ — "This is what my lungs look like [N] days off vapes" → scan
2. _Day 1 vs now_ — split-screen organs
3. _The craving_ — real urge, open SOS, breathe, scan
4. _Why I built it_ — chest-pain story, raw, 30s, no music
5. _Receipts_ — "is the science real?" → tap stats → NHS/NIH citations
6. _Member proof_ (week 3+) — founding member before/after

CTA soft, always the same: "founding access in bio."

---

## 6. Scoreboard (copy into a spreadsheet Day 1)

| Col                                 | Definition                                  |
| ----------------------------------- | ------------------------------------------- |
| $ collected (cum.)                  | The metric. Everything else is a diagnostic |
| Sales by SKU                        | Lifetime / cohort / coaching / IAP          |
| Visitors → checkout clicks → sales  | Conversion chain; fix the weakest link      |
| DMs sent / replies / sales-from-DMs | Outreach engine health                      |
| Content posted / best hold-rate     | Creative engine health                      |
| Founding counter                    | Public scarcity number                      |

Benchmarks to expect: page → purchase ~1%; DM → reply ~20–30%;
reply → sale ~10–20%; Reddit post → 100–600 visitors if it lands.

## 7. Checkpoints — if/then, no feelings

**Day 7 — Is the machine on?** Page live, checkout works, ≥1 sale (even warm).
_If $0 and zero checkout clicks:_ traffic problem — double DM volume, post
Reddit #1 immediately. _If clicks but $0 sales:_ offer problem — add
pay-what-you-want ($39 anchor, $19 floor) for 72h and DM every clicker.

**Day 14 — Which channel is working?** ≥$300 cumulative expected. Rank
$/hour by channel (DMs vs Reddit vs TikTok) and shift 70% of daily time into
the top one. _If <$150:_ cut the cohort (don't run it for 2 people — refund
and fold them into coaching), go all-in on lifetime volume + DMs.

**Day 21 — Scale or grind?** ≥$600 expected. _If a TikTok broke 50k views:_
aggressive path is live — prep Spark Ads for Day 28. _If not:_ the grind path
still reaches $1k on DMs + deadline week; increase to 15 DMs/day.

**Day 30 — honest accounting.** $ collected, refund rate (<10% healthy),
testimonials captured, and the one channel that earned month 2's focus.

## 8. What is explicitly OUT this month

Paid ads before a proven organic creative · HealthKit · AI coach · widgets ·
Android polish · community feed · any feature-ideas item not in §2 · press ·
App-Store-optimization iterations beyond B4 · redesigns of any kind.

Every one of these is a good idea. None of them collects cash by August 3.
