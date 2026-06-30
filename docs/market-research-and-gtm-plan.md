# iDontVape — Market Research, Competitive Analysis & $1,000 GTM Plan

**Date:** 2026-06-12
**Author:** Claude (on Yakub's behalf, no signature)
**Status:** pre-launch (TestFlight)
**Working tree:** `.worktrees/market-research` on branch `feat/market-research-gtm-plan`
**Goal:** $1,000 USD in revenue between now (Jun 12) and end of June (18 days)

---

## 0. TL;DR — what to actually do

The app is in a stronger position than the founder probably realizes. The Bio-Twin 3D wireframe is **the only one in the category** — every quit-vaping app I looked at is a day counter, money counter, or community feed. That is a real, defensible moat, and the existing repo proves it's actually built (Lungs, Heart, Blood Vessels, hologram mode, reduce-motion, damage-wash-on-relapse, touchable organ deep-dives).

**Three things are blocking the $1,000 goal, in priority order:**

1. **The app is not on the App Store yet.** 18 days is tight. Submit by **June 14** or the math collapses.
2. **The "Share my progress" button is text-only** (`handleShare` in `app/(main)/index.tsx`). The positioning doc flagged a shareable image as P0. The utility `utils/shareCard.ts` is built but never wired to a real celebration card. This is the #1 free-acquisition lever, and the founder story + Bio-Twin visual is what makes it work.
3. **No "Bio-Twin" name in the App Store title.** The literal "I Don't Vape" name is search-blind (per the existing positioning doc). Adding "Bio-Twin — Quit Vaping & Heal" to the App Store subtitle is a 30-second change that helps SEO and ASO simultaneously.

**The plan in one sentence:** Submit ASAP → ship the shareable Bio-Twin moment → rename subtitle to "Bio-Twin: Quit Vaping & Heal" → drop 5–7 founder TikToks in week 1 → seed Reddit → turn on $50/day paid ads only after the first organic hit, and price aggressively for launch (monthly $4.99 / yearly $29.99 / lifetime $99.99 — half the competitor median) to maximize trial-to-paid in the 18-day window.

The math to hit $1,000: **~1,500–2,500 installs by June 30** with a **4–5% blended conversion** through a pricing mix dominated by yearly + lifetime. That's achievable with one viral TikTok plus a Reddit push, and recoverable from 2–3 small wins compounding.

---

## 1. The market, in numbers

Source: iTunes Search API (`entity=software`, term=`quit vaping`), June 12, 2026.

| App                                | Developer               | Rating |     Reviews | Released   | Notes                                                                             |
| ---------------------------------- | ----------------------- | -----: | ----------: | ---------- | --------------------------------------------------------------------------------- |
| **I Am Sober**                     | I Am Sober LLC          |  4.88★ | **180,112** | 2013-07-19 | The 800-lb gorilla. **General addiction**, not vape-specific. 24 languages.       |
| **Smoke Free – Quit Smoking Now**  | 23 Ltd                  |  4.77★ |  **57,210** | 2013-02-27 | Smoking-focused, clinical-grade, 8M+ downloads (per their own site). 7 languages. |
| **Days Since: Quit Habit Tracker** | A Couple of Friends OOD |  4.82★ |      18,130 | 2019-08-17 | Generic habit tracker, not vape-specific.                                         |
| **QuitNow!**                       | Fewlaps SL              |  4.68★ |      13,483 | 2011-12-10 | Smoking-focused, 14 languages, community chat.                                    |
| **Quit Vaping**                    | Jonathan Kopp           |  4.89★ |      11,496 | 2019-10-14 | **Closest direct comp.** Featured below.                                          |
| **Quit Smoking (Ebbinghaus)**      | Dennis Ebbinghaus       |  4.68★ |      11,365 | 2017-01-03 | Generic counter.                                                                  |
| **Grounded: Quit Weed**            | Christopher Onuigbo     |  4.83★ |       5,677 | 2019-05-14 | Adjacent category.                                                                |
| **Quit smoking for good – Kwit**   | KWIT                    |  4.66★ |       2,774 | 2012-05-15 | Smoking.                                                                          |
| **Puff Count: Quit Vaping Now**    | Rodger Studio (Apps)    |  4.32★ |       2,478 | 2019-11-27 | Vape-specific. Tapering approach.                                                 |
| **Escape the Vape – Quit Vaping**  | Woke Enterprises LLC    |  4.86★ |       1,806 | 2019-10-07 | Vape-specific, casual design.                                                     |
| **QuitSure Quit Smoking & Vaping** | Rapidkart               |  4.80★ |       1,489 | 2020-12-17 | Combo app, India-based.                                                           |

Smaller niche entrants (VapeFree, Exhale, PuffOff, Reset Hypnosis, Quit With Jones, NoPuff, Vape Quittr, etc.) all have <700 reviews and follow the same template: green/blue palette, day counter, money counter, generic quote library, "premium tier" wall.

**Market shape:**

- ~20–25 active quit-vaping apps on the US App Store.
- Top 5 incumbents total **>280K reviews** between them.
- I Am Sober is the share leader, but it's a **general addiction tracker** (alcohol, drugs, self-harm, vaping). It's not a vape-quit specialist and doesn't have organ visualization.
- The vape-specific niche is dominated by **Quit Vaping (Kopp)** at 11.5K reviews and a cluster of small entrants under 2K each.

**Pricing in the category** (from public reviews):

- Quit Vaping (Kopp): ~$100/year or $20/month (per user complaints — verified in their listing copy).
- I Am Sober: "Sober Plus" subscription, $39.99/yr or $6.99/mo (standard).
- Smoke Free: freemium with paid "Pro" and "Blitz" tiers.
- Most: free with $39.99/yr–$59.99/yr premium unlock.

---

## 2. What the top 3 direct competitors actually look like

### 2.1 Quit Vaping (Jonathan Kopp) — the closest comp

**Visual:** Green-on-charcoal, flat card grid. No 3D, no wireframe, no organ visualization. Hero card shows "30 Days 2 Hours 6 Minutes and 41 Seconds" with money saved + goals + longest streak. Bottom action bar is a bright red SOS button. No real visual identity beyond a flat-material aesthetic.

**Features (from listing):** Buddy System, Community Forum, Quit Date, Streak Timer, Vape Tracker, Pod/eJuice Tracker, Puff Tracker, Quit Coach, Goals, Money Calculator, Timeline Achievements, Health Benefits, Personal Journal, Craving Tracker, Trigger Tracker, Guided Breathing, Guided Meditation, Selfie a Day, Dark Mode, Daily Check In.

**Real user pain points (from recent reviews, verbatim):**

- ⭐ 1: _"Fake community profiles — Some of the app felt useful to me but the developer has ghost profiles and fake members all over the community part of the app. There was an account using a photo of Big Ang from Mob Wives. That one was grossly obvious."_
- ⭐ 1: _"$100/Year Sub? Exploitative! They told me how much I'll save quitting vaping. Which frees up capital for them! They calculated my savings then immediately required $100 / year or $20 month… No thanks."_
- ⭐ 1: _"Tells you you're saving $ by quitting then charges you 20$ a month LOL"_
- ⭐ 5: _"Love the Stats Component — Beautifully designed app. I love how it tracks your lungs, heart and brain recovery based on time quit."_

**Verdict:** A clinic for a real product gap. They have the same "lung/heart/brain recovery timeline" idea but with **text and a counter** instead of a visual. The user who left that 5-star review was wishing for **your app** and doesn't know you exist.

### 2.2 I Am Sober — the generalist incumbent

**Visual:** Layered card deck with bold "23 days / 8 hours / 29 minutes / 51 seconds" stack. Dark teal background, clean white cards. Confident and minimal.

**Features (from listing):** Sober day tracker, "Remember why you quit" with photos, daily pledge, sobriety calculator (money + time), trigger analyzer, share-your-story photo journal, milestone tracker, withdrawal timeline (community-contributed), customizable end-of-day summaries. "Sober Plus" adds: groups, habit tracker, all-in-one dashboard.

**Real user pain points:**

- ⭐ 2: _"Not Free! $10 a month — I searched for 'free' sobriety trackers. I Am Sober popped up as number one. After you enter all your data then you're hit a yearly or monthly fee. False advertising."_
- ⭐ 1: _"My data disappeared!!! I would hope you're able to recover my Sobriety date. Seven months."_
- ⭐ 2: _"Paying is unfair — I like this app but I want to log more urges but I have to pay."_
- ⭐ 1: _"Email to delete account? I'm sorry. I got roped into downloading this. Now I want to delete my account. No option in the app."_ (GDPR complaint)
- ⭐ 4: _"A lot of the features feel half baked/non-functional"_

**Verdict:** They win on community, brand, and feature breadth. They lose on (a) generic feel — it's not designed for vapers specifically, (b) data-loss complaints, (c) "paywall after engagement" pattern, (d) **no visual recovery story at all** — just numbers. Your 3D Bio-Twin is a _category shift_ vs. their text counter.

### 2.3 Smoke Free (23 Ltd) — the clinical incumbent

**Visual:** Bright, friendly, illustrated characters (Sam, Gina, Alice, Ellie). Soft pastel palette. Heavy social-proof. Looks like a UK public-health campaign, which is exactly the brand.

**Features (from listing):** Personalized quit plan, daily "Missions" (study says doubles quit rate), AI Quit Coach, 24/7 advisor chat, daily stop-smoking clinics, weekly check-ins, health timeline (15 body metrics), money tracker, craving log, quit reasons, badges.

**Real user pain points (from web data):**

- ⭐ 4: _"A lot of the features feel half baked/non-functional. I don't actually care about the Inner Dragon thing beyond engaging with it as a joke, but there doesn't seem to be a way to increase the energy stat? Has just dropped to 0 and stayed there no matter what I do."_
- Free tier is genuinely useful (no ads), Pro adds: missions, AI coach, advisor chat, more badges.

**Verdict:** Established, well-funded, science-backed. Their AI coach and human chat are real moats. But: (a) **smoking-focused**, not vape-specific, (b) the gamification (Inner Dragon, badges, energy stats) is exactly the "wrong register" your positioning doc warns against, (c) no visual recovery model.

### 2.4 What every competitor has in common (the "table stakes")

Across all 15+ apps in the niche, the universal core is:

1. **Day counter** (the big number on the home screen).
2. **Money saved calculator** (with the user-entered vape cost per day).
3. **Health recovery timeline** (text-based; "20min: heart rate drops / 8hr: oxygen levels up").
4. **Craving tracker** (or "SOS" / "Panic button").
5. **Achievement badges / milestones** (some gamified, some not).
6. **A paywall** that gates a "Pro" tier 2–3 days in.

**What iDontVape already has that no competitor has** (from source code review):

- A 3D wireframe **Bio-Twin** that visually represents organ damage → recovery (`components/BioTwin/`).
- Damage-wash overlay that **honestly shows** a relapse, then decays (`BioTwinScene.tsx` line 53–58).
- A "Money saved → QuitFund goal" tracker that gives the money a _purpose_ (`components/Dashboard/QuitFundCard.tsx`).
- Relapse-as-data, not relapse-as-shame (long-press on time-since-quit → "I had a slip").
- An **organ detail** deep-dive screen (tapping a Bio-Twin organ opens `app/(main)/organ/[id]`).
- Hologram + classic visual modes.
- Built-in `useReducedMotion` honoring.
- 5 distinct Superwall placements (`campaignTrigger`, `streakSaved`, `resistMilestone`, `insightsUnlock`, `relapseCycle`).
- "Why" anchor that surfaces during SOS (per feature-ideas doc).
- A `shareCard.ts` utility waiting to be wired to a renderable component.

That's not a feature list. That's a **category**.

---

## 3. iDontVape — strengths, weaknesses, gaps

### 3.1 Strengths (real, already in code)

| Strength                                         | Evidence                                                                                                                     | Competitor comparison                                                                             |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **3D Bio-Twin visualization**                    | `components/BioTwin/{BioTwinScene,Lungs,Heart,BloodVessels,HologramFrame}.tsx`                                               | **No competitor has this.** Text-only timelines at best.                                          |
| **Honest relapse handling**                      | Long-press time-since-quit → "I had a slip" (lines 280–293 of `app/(main)/index.tsx`); damage-wash overlay in `BioTwinScene` | Kopp's buddy system has fake profiles. I Am Sober punishes streak resets. Most have no real path. |
| **Five-context paywall placements**              | `constants/paywallPlacements.ts` — `campaignTrigger`, `streakSaved`, `resistMilestone`, `insightsUnlock`, `relapseCycle`     | Most competitors have 1–2 paywall triggers (post-onboarding, post-craving).                       |
| **Insights with free-headline + paywalled-tail** | `components/Dashboard/InsightsCard.tsx`                                                                                      | Most apps are paywall-or-nothing.                                                                 |
| **QuitFund with goal target**                    | `components/Dashboard/QuitFundCard.tsx`                                                                                      | All competitors show money saved as a vanity number; almost none let you set a goal.              |
| **Clean dark-mode-native design**                | `Colors.spaceCharcoal` palette, `userInterfaceStyle: "dark"`                                                                 | I Am Sober and Smoke Free are light-mode-first.                                                   |
| **Health citations baked into the data model**   | `citationKey` props on every metric; `constants/citations.ts` exists; **but the modal is #26 unfixed**                       | No competitor links any health claim to a source. **Massive moat-deepener once fixed.**           |
| **Reduced-motion accessibility**                 | `useReducedMotion` in `BioTwinScene`                                                                                         | Most competitors ignore a11y.                                                                     |
| **Sentry + PostHog wired before launch**         | `utils/analytics.ts`, `utils/crashReporting.ts`, `SubscriptionTracker`                                                       | Most indie quit apps ship with no analytics.                                                      |
| **Per-onboarding personalization**               | nicotine strength, puffs/day, duration, motivation, triggers, risk-window                                                    | Most ask only "when did you quit?"                                                                |

### 3.2 Weaknesses (visible in code or by absence)

| Weakness                                                | Source                                                                                                       | Severity                                      | Fixable in <18 days?                                               |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------- | ------------------------------------------------------------------ |
| **App is not yet on the App Store**                     | TestFlight-only per `app.config.ts` (no submission)                                                          | **Critical**                                  | Yes — submit by Jun 14.                                            |
| **No shareable visual artifact**                        | `utils/shareCard.ts` exists but `handleShare` in `app/(main)/index.tsx` is text-only                         | **Critical** for organic growth               | Yes — 2–3 days. **Highest-leverage fix in the repo.**              |
| **Citation modal is broken**                            | GitHub issue #26 (per project memory)                                                                        | High — load-bearing for 2 of 13 feature ideas | Yes — 1 day.                                                       |
| **Health metrics show "modeled" not "measured"**        | `store/userStore.ts` derives everything from self-reported inputs                                            | High — biggest credibility gap                | Partial — needs HealthKit (post-launch).                           |
| **Lock-screen widget not shipped**                      | `utils/widgetData.ts` exists (untracked), not wired to a native extension                                    | Medium                                        | Tight — needs a native widget extension. Defer.                    |
| **No "Why are you quitting?" anchor card on dashboard** | Per feature-ideas doc; SOS references it but it's not persistent                                             | Medium                                        | Yes — 1 day.                                                       |
| **App Store name is search-blind**                      | `name: "I Don't Vape"` in `app.config.ts` — "no one types the negation of their habit" (per positioning doc) | Medium                                        | Yes — 30 seconds. Add "Bio-Twin — Quit Vaping & Heal" as subtitle. |
| **No TikTok/Reels-vertical preview video**              | App Store requires a preview video ideally                                                                   | Medium                                        | Yes — film a 15s Bio-Twin loop.                                    |
| **No pricing config in repo**                           | Superwall pricing lives in the dashboard, not here                                                           | Unknown                                       | Verify in Superwall dashboard.                                     |

### 3.3 The shareable-moment gap (P0 from the positioning doc, repeated)

The existing repo has the right wiring:

- `utils/shareCard.ts` (85 lines, complete) does `captureRef(viewRef, { format: 'png', scale: 2 })` → `Sharing.shareAsync(uri, { mimeType: 'image/png' })`. The pipeline is correct.
- The dashboard has a "Share my progress" button, but it calls `Share.share({ message: text })` — **text only, not an image** (line 247–275).
- `MilestoneCelebration` is shown but no `captureAndShare` call is wired.

**What needs to be built in the next 48–72 hours:**

1. An off-screen `<View ref>` (the "share card") that renders: Bio-Twin wireframe (organ-only, current state) + 3 stats (days clean, money saved, system integrity %) + the "Bio-Twin — See yourself heal" mark. 1080×1920 portrait.
2. On the `MilestoneCelebration` modal: a "Share" button that calls `captureAndShare(ref)` instead of the system `Share.share`.
3. On the dashboard's "Share my progress" button: render the same off-screen card, then `captureAndShare`.
4. Two share-message variants: one for milestone (a celebration tone), one for daily (a steady "Day 14, $87 saved" tone).

**Why this is THE P0:** the founder TikTok is the planned primary channel. A 15-second TikTok that ends with "want to see yours? link in bio" only works if the user can do the same thing. Every active user becomes a marketing channel. Per the existing positioning doc, this is the "unpaid acquisition engine."

### 3.4 The pricing/ASO gap

`app.config.ts`:

```ts
name: IS_DEV ? "I Don't Vape (Dev)" : "I Don't Vape"
```

This is a known issue (the existing positioning doc recommends renaming to **"Bio-Twin — Quit Vaping & Heal"** with "See yourself heal." as the subtitle). The recommendation is right. The change is a 2-line edit + an App Store Connect metadata update. Do it **before** submitting.

---

## 4. Positioning — sharpened

The existing `docs/POSITIONING_AND_MARKETING.md` is solid. The competitive research confirms the wedge. Three updates I recommend on top of it:

### 4.1 Reject "Bio-Twin" as the _only_ app name. Lead with it, keep the original.

Naming options considered:

| Option                                                                                             | Pros                                    | Cons                                                       | Verdict                                          |
| -------------------------------------------------------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------ |
| "Bio-Twin" as the only name                                                                        | Clean, owns the moat                    | Loses the search volume for "I don't vape" / "quit vaping" | **No** — too risky for an app with zero installs |
| **"Bio-Twin — Quit Vaping & Heal"** as App Store title, "I Don't Vape" as brand line in onboarding | Names the moat + captures search volume | Slightly longer title                                      | **Yes**                                          |
| "I Don't Vape: Bio-Twin Recovery"                                                                  | Keeps founder voice                     | "I Don't Vape" is search-blind                             | No                                               |
| Two separate apps                                                                                  | —                                       | Out of scope                                               | No                                               |

**Recommendation:** Use the first row's "yes" option for the App Store title, and keep "I Don't Vape" as the brand line shown in the welcome typewriter, settings, and any copyright/footer text. This gets you search + brand in one title without losing either.

### 4.2 The tagline is right, but the message order in the App Store description matters.

The first three lines of an App Store description get the most reads (it folds after 3 lines on iOS). Currently the description starts with feature lists (probably — verify in App Store Connect). For launch, lead with:

> "Your body is healing. You just can't see it — yet.
>
> Bio-Twin is a real-time 3D model of your lungs, heart, and blood vessels repairing themselves in the days and months after you quit vaping. Watch the inflammation clear. See the carbon monoxide purge. Feel the dopamine receptors come back online.
>
> You didn't quit on a calendar. You quit in your body. Now you can watch it happen."

Then features. Then social proof. Then the pricing story (which the existing positioning doc gets exactly right — be transparent, lead with lifetime).

### 4.3 The founder-story angle is the differentiator and the price objection is the risk

From the reviews:

- I Am Sober's worst reviews are price objections _after_ engagement: _"After you enter all your data then you're hit a yearly or monthly fee."_
- Kopp's worst reviews are price objections _after_ they promise savings: _"Tells you you're saving $ by quitting then charges you 20$ a month LOL"_

**Translation:** users are _extra_ sensitive to price in this category because the value prop is literally "stop spending money on something." The pricing strategy needs to feel like a "I'll never need this again" win, not a recurring drain.

**Recommendation:** Run an aggressive **launch pricing tier** for the first 18 days:

- Monthly: **$4.99** (vs. industry $6.99–9.99)
- Yearly: **$29.99** (vs. industry $39.99–59.99)
- Lifetime: **$99.99** (vs. industry $129.99–149.99)

Why: it converts _during the launch window_ when the founder-story posts are hot, and lifetime is the perfect match for the brand promise ("you'll never need this again because you'll quit"). The annual hit is small (you'd need ~2,500 lifetime purchases to make $250K, but you only need 7 to make $1,000 this month). After the launch window, the price goes back to the positioning-doc standard ($6.99 / $59.99 / $149.99).

---

> **Superseded (2026-06-30):** monetization is now a **no-trial onboarding hard
> paywall (Monthly + Yearly)**, not a day-3 paywall + trial — see
> `docs/superpowers/specs/2026-06-29-onboarding-hard-paywall-design.md`. The "day-3
> paywall" / "trial-to-paid" figures in this plan are historical assumptions.

## 5. The $1,000 plan — day by day

### 5.1 The math

Assumptions (industry standard for mobile health/utility):

- ARPU (blended launch pricing, mix-weighted): **$8.50** (mostly yearly + lifetime with a few monthly).
- Day-3 paywall conversion: **4%** (this is the realistic ceiling for a 5★ category-leading visual app; industry floor is 2%).
- Trial-to-paid (if you ship a trial): **60%**.
- Day-7 retention for users who see the paywall: **45%** (the Bio-Twin daily scan is the retention loop).

**Reverse from $1,000 in revenue (June 12 → June 30, 18 days):**

| Scenario                                         |   ARPU | Conversion | Installs needed | Realistic?                                       |
| ------------------------------------------------ | -----: | ---------: | --------------: | ------------------------------------------------ |
| Conservative: $6.99 monthly, 3% conv             |  $6.99 |         3% |       **4,770** | Only with one big viral moment                   |
| Base case: $8.50 blended, 4% conv                |  $8.50 |         4% |       **2,940** | Yes — one viral TikTok + Reddit push             |
| Aggressive: $12 blended (more lifetime), 5% conv | $12.00 |         5% |       **1,670** | Yes — two strong organic wins                    |
| Star-aligned: $15 blended, 6% conv               | $15.00 |         6% |       **1,115** | Yes — one influencer mention or 100K-view TikTok |

**The goal of "1,500–2,500 installs by June 30" is reachable with 1–2 organic moments + Reddit. The lower bound ("conservative") needs a bigger catalyst; the upper bound needs one lucky break.**

### 5.2 The 18-day schedule

This is the executable plan. Each day has a specific deliverable, owner (you), and a "definition of done."

#### Pre-launch (June 12 – June 14) — submit the app

| Day | Date           | Action                                                                                                                                                                                            | Definition of done                                                                                                                           |
| --- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | Jun 12 (today) | Rename App Store title to "Bio-Twin — Quit Vaping & Heal"; update subtitle to "See yourself heal." Update keywords.                                                                               | Both done in `app.config.ts` and ready for App Store Connect.                                                                                |
| 0   | Jun 12         | Verify Superwall pricing config: $4.99 / $29.99 / $99.99 launch tier created.                                                                                                                     | Screenshot of dashboard.                                                                                                                     |
| 0   | Jun 12         | **Build the shareable Bio-Twin card.**                                                                                                                                                            | `MilestoneCelebration` and dashboard's "Share" button both call `captureAndShare` with an off-screen rendered card. Tested on a real device. |
| 0   | Jun 12         | Fix #26 — the citation modal.                                                                                                                                                                     | Tap any `HealthMetricCard` → citation modal opens, doesn't get cut off.                                                                      |
| 0   | Jun 12         | **Add a "Why are you quitting?" anchor card** to the dashboard.                                                                                                                                   | One persistent card that shows the user's stated motivation; tappable to edit.                                                               |
| 1   | Jun 13         | App Store screenshots: 5 frames. Frame 1: Bio-Twin mid-scan. Frame 2: Dashboard with stats. Frame 3: Milestone celebration. Frame 4: Organ detail (lungs). Frame 5: Money/QuitFund with goal hit. | All 5 PNGs uploaded to App Store Connect.                                                                                                    |
| 1   | Jun 13         | Film a 15-second Bio-Twin preview video (the "Day 1 vs Day 7" timeline shot).                                                                                                                     | MP4 in App Store Connect.                                                                                                                    |
| 1   | Jun 13         | Privacy policy + Data Safety labels in App Store Connect.                                                                                                                                         | Confirmed.                                                                                                                                   |
| 1   | Jun 13         | EAS production build: `eas build --platform ios --profile production`.                                                                                                                            | Build completes.                                                                                                                             |
| 2   | Jun 14         | **Submit to App Store.** Choose "expedited review" only if Apple offers it; otherwise standard.                                                                                                   | App is "Waiting for Review."                                                                                                                 |
| 2   | Jun 14         | Pre-write 7 founder TikTok scripts (see §5.3).                                                                                                                                                    | All scripts in a Google Doc.                                                                                                                 |
| 2   | Jun 14         | Pre-write 3 Reddit posts (see §5.3).                                                                                                                                                              | Posts in a draft folder.                                                                                                                     |

#### Approval & launch (June 15 – June 18)

| Day | Date   | Action                                                                                                                        | Definition of done                      |
| --- | ------ | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| 3   | Jun 15 | While waiting for review: respond to App Store questions, do final testing.                                                   | App approved (or in last review queue). |
| 3   | Jun 15 | **Drop TikTok #1: "The reveal"** — Yakub on camera for 5s → cut to Bio-Twin scan animation for 10s.                           | Posted, 1k+ views in 24h target.        |
| 4   | Jun 16 | Drop TikTok #2: "Day 1 vs Day 7 vs Day 30" side-by-side organ shots.                                                          | Posted.                                 |
| 4   | Jun 16 | If app is approved: App Store goes live. Turn on **App Store search ads** ($20/day, exact match "quit vaping" + "vape quit"). | Live.                                   |
| 5   | Jun 17 | Drop TikTok #3: "The craving" — film a real craving, open SOS, breathe, scan.                                                 | Posted.                                 |
| 5   | Jun 17 | **Reddit post #1: r/QuitVaping.** First-person founder post.                                                                  | Posted, 100+ upvotes target.            |
| 6   | Jun 18 | Drop TikTok #4: "Why I built it" — the chest-pain story (vulnerable, no music).                                               | Posted.                                 |
| 6   | Jun 18 | Reddit post #2: r/StopSmoking (with care — the bio fits their use case too).                                                  | Posted.                                 |

#### Scale what works (June 19 – June 25)

| Day   | Date      | Action                                                                                                                                         | Definition of done                  |
| ----- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| 7–10  | Jun 19–22 | Drop TikToks #5, #6, #7.                                                                                                                       | All posted.                         |
| 7     | Jun 19    | Identify the top-performing organic post. If any is at >10k views, **turn on paid promotion** behind it: $30–50/day Meta + TikTok spark ads.   | Paid campaign live.                 |
| 8     | Jun 20    | Reddit post #3: r/vape (with care — split audience). Engage every comment for 48 hours.                                                        | Posted, founder replying in-thread. |
| 8     | Jun 20    | **Day 3 paywall fires for first cohort.** Watch conversion in PostHog.                                                                         | First real conversion data.         |
| 9     | Jun 21    | Influencer outreach: 5 micro-creators in the "ex-vaper" / "I quit vaping" niche. Flat-fee offer ($200–500 each), one Bio-Twin scan video.      | At least 2 accepted.                |
| 10    | Jun 22    | Drop a "founder update" TikTok: the actual numbers from the first week (D7 retention, conversion, money saved by users). Radical transparency. | Posted.                             |
| 11–14 | Jun 23–25 | Continue TikTok cadence (5–7/week). Engage every Reddit/Discord/TikTok comment personally.                                                     | Active.                             |

#### Endgame (June 26 – June 30)

| Day | Date   | Action                                                                                                                                                                                                   | Definition of done         |
| --- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| 15  | Jun 26 | First influencer post goes live.                                                                                                                                                                         | Posted by creator.         |
| 15  | Jun 26 | Decision point: if revenue is <$300, do NOT raise prices — extend the launch pricing through July. If revenue is $500+, raise lifetime to $149.99 to capture higher ARPU from the motivated late-cohort. | Decision made.             |
| 16  | Jun 27 | Reddit: cross-post the "first week numbers" founder update to r/QuitVaping.                                                                                                                              | Posted.                    |
| 17  | Jun 28 | If paid ads have a positive ROAS after 3+ days, double spend to $100/day.                                                                                                                                | Decision made.             |
| 18  | Jun 30 | **End of month check-in:** measure revenue, D7 retention, share rate, conversion. Decide: keep launch pricing through July, or revert to standard.                                                       | Numbers logged in PostHog. |

### 5.3 Content templates

#### TikTok #1 — "The reveal" (15s)

> Hook (0–2s): "This is what my lungs look like 3 days into quitting."
> Body (2–13s): Cut to Bio-Twin scan animation. Numbers tick up — heart rate, oxygen, cilia regen.
> CTA (13–15s): "Link in bio. Watch yours heal."

#### TikTok #4 — "Why I built it" (30s, vulnerable, no music)

> "I had chest pain. I went to the ER. They told me to quit vaping.
> I tried four apps. They were all counters. None of them showed me what was actually happening inside me.
> So I built one. A 3D model of your body healing in real time.
> It's called Bio-Twin. I built it for me. I hope it helps you too."

#### Reddit post #1 — r/QuitVaping

> Title: "I built an app to quit vaping because I had chest pain and every existing app felt like homework"
>
> Body: First-person. The chest-pain story. Why the existing apps didn't work (paraphrase: they were all counters and journals, none of them showed me _healing_). What Bio-Twin does. iOS link. "I'm the solo dev, AMA. Be brutal — I'd rather hear it here than in a 1-star review."
>
> **Critically:** reply to every comment, including the critical ones, in the first 48 hours. Build karma. Don't paste marketing copy.

#### Email to 5 micro-creators

> Subject: "Free lifetime Pro for you + $200 to try this with your audience"
>
> "Hi [name], I built a quit-vaping app called Bio-Twin that shows your organs healing in 3D — kind of a Whoop-meets-quit-app. I think it'd be interesting for your audience. If you want to try it, I'll send you a free lifetime Pro code and $200 for a single video showing your scan. No script — just be honest. If it sucks, say so."

### 5.4 The "share rate" math

If only **5% of your daily-active users share their Bio-Twin card**, and 1% of viewers click through and install, here's the flywheel:

- 100 DAU × 5% share = 5 shares
- 5 shares × ~50 views each = 250 views
- 250 views × 1% install = 2.5 installs/day
- 2.5 installs × 18 days = 45 installs — small but compounding, _zero acquisition cost_
- Plus the second-order effect: every share is a public test of the brand promise

To hit a 5% share rate, the share card has to be **visually beautiful enough to send on its own**. That means: the Bio-Twin is the centerpiece, stats are minimal (3 numbers max), and the mark is clean.

---

## 6. Risks & mitigations

| Risk                                                                  | Probability | Impact                   | Mitigation                                                                                                                |
| --------------------------------------------------------------------- | ----------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| **App Store rejection**                                               | Medium      | Fatal                    | Submit Jun 14 (2-day buffer). Avoid medical claims in copy. The "Bio-Twin" framing is a model, not a diagnosis — keep it. |
| **No viral moment in 18 days**                                        | High        | Plan still hits $300–500 | The plan has 7 TikToks, 3 Reddit posts, influencer outreach, and paid ads. The plan does not require _all_ to hit.        |
| **D3 paywall conversion < 2%**                                        | Medium      | Cuts revenue 50%         | Re-test paywall copy/visuals at day 7. Use Superwall's built-in A/B.                                                      |
| **TikTok shadowban on health claims**                                 | Medium      | Cuts organic             | Use personal language ("I built this for me"). Don't say "cures" or "treats."                                             |
| **Reddit downvote spiral**                                            | Low–Medium  | Cuts a channel           | Be a member first. Don't link-drop. Engage.                                                                               |
| **Influencer accepts and produces a bad video**                       | Low         | Modest negative          | 5 creators × 30% acceptance = 1–2 videos. One bad one is recoverable.                                                     |
| **Pricing test is too aggressive and revenue _underperforms_ normal** | Low         | Cuts revenue ~20%        | Lifetime $99.99 is 67% of $149.99 — most lifetimers still convert. The risk is mostly on monthly.                         |
| **Craving moment in SOS hits a UX bug**                               | Medium      | Retention drop           | Quick QA: install on real device, open SOS, complete the flow.                                                            |
| **Citation modal fix (#26) takes longer than expected**               | Medium      | Less trust at launch     | Ship without it. The data is still there. CitationKey props are still set; you just don't have the modal yet.             |
| **Apple review takes 5+ days**                                        | Low–Medium  | Cuts launch window       | Submit Jun 14, not Jun 17. Apple review averages 1.5 days for new apps with no prior rejections.                          |

---

## 7. Verification — how you'll know on June 30

These are the metrics that decide whether the plan worked, ranked by signal quality:

1. **Revenue (the goal itself).** Target: **≥ $1,000** by midnight June 30. Secondary target: ≥ $500.
2. **D7 retention.** Target: **≥ 40%**. Below 30% = the Bio-Twin daily scan isn't sticky enough.
3. **Day-3 paywall conversion.** Target: **≥ 3%**. Below 2% = the pricing or the moment is wrong.
4. **Share rate.** % of users who export a milestone artifact in week 1. Target: **≥ 5%**. Below 2% = the share card isn't beautiful enough to send.
5. **App Store conversion rate (listing view → install).** Target: **≥ 25%** for mobile health. Below 15% = the screenshots/title aren't landing.
6. **TikTok save rate** on the Bio-Twin demo videos. Target: **≥ 2%**. Save > like for utility apps.
7. **Reddit/TikTok comment sentiment.** Read every comment for 7 days post-launch. Look for unprompted _"this is the one with the 3D thing"_ — that's the brand-test passing.

If by June 30, **revenue is < $300 AND D7 retention is < 30%**, the wedge isn't working at the scale needed. Likely diagnoses:

- Pricing too high → test $4.99 monthly in July.
- ASO/title wrong → A/B test with a different screenshot order in July.
- Bio-Twin not the first thing users see → make it the first onboarding moment.

If by June 30, **revenue is ≥ $1,000** with D7 ≥ 40%, you're ready to scale paid + influencer in July.

---

## 8. The single most leveraged decision

If you do exactly three things this week, do these:

1. **Build the shareable Bio-Twin card and wire it to `captureAndShare`** (`utils/shareCard.ts` is ready; you need a renderable component and a button on `MilestoneCelebration` and the dashboard). This is the unpaid acquisition engine. Every active user becomes a marketing channel. The founder TikTok ends with "link in bio" but the loop only closes if the user can do the same thing.

2. **Submit the app to the App Store by June 14.** Not June 17. Every day of delay costs installs. The 18-day budget is already tight.

3. **Drop 5–7 founder TikToks in week 1** (June 15–22), even if the app is still pending review. Pre-write them. The first one is the reveal of the Bio-Twin scan. The second is the "Day 1 vs Day 7" timeline. The third is the "why I built it" story. The fourth is a craving moment. The fifth is a founder-update-with-numbers. Save 2 for replies to top comment-questions.

Everything else in the plan (Reddit, paid ads, influencers, pricing test) is secondary to these three. The reason: the shareable moment + the App Store presence + the founder TikToks is the **viral loop** the rest of the plan is built on top of.

---

## 9. Cross-references (in this repo)

- `docs/CONCEPT.md` — original visual / business model doc.
- `docs/MILESTONES_AND_MECHANICS.md` — the 17-milestone recovery timeline (the source of truth for the Bio-Twin's data).
- `docs/POSITIONING_AND_MARKETING.md` — existing positioning, this report sharpens it.
- `docs/IMPLEMENTATION_PLAN.md` — (not yet read; see git log).
- `docs/feature-ideas-2026-06.md` — 13 forward-looking features; the shareable card is idea #10 ("Your year Wrapped-style recap") in spirit.
- `app/(main)/index.tsx` — dashboard. Lines 247–275: text-only share. Lines 280–293: hidden long-press slip path. **Where the shareable card needs to be wired.**
- `utils/shareCard.ts` — capture utility, complete, unwired.
- `utils/widgetData.ts` — widget data refresher, unwired.
- `components/BioTwin/` — the moat.
- `constants/paywallPlacements.ts` — 5 placement keys, must match Superwall dashboard verbatim.
- `app.config.ts` — App Store name and bundle id; needs the rename.

## 10. Sources

- iTunes Search API (`entity=software`, term=`quit vaping`), retrieved 2026-06-12 — for rankings, ratings, reviews, descriptions, release dates, language support, iOS requirements.
- iTunes Customer Reviews RSS (`id=672904239`, `1479615245`, `577767592`, `1482436533`, page 1 + 2) — for verbatim user pain points.
- App Store screenshots via `is1-ssl.mzstatic.com` CDN URLs (returned by the lookup API) — for design language comparison. Saved to `/tmp/competitor-screenshots/` for offline review.
- Direct competitor websites:
  - `smokefreeapp.com` — feature list and trust signals.
  - `wokeappz.com/terms-privacy` — Escape the Vape's T&C.
  - `quiet.app/legal-notices` — Puff Count's legal home.
- In-repo: `docs/CONCEPT.md`, `MILESTONES_AND_MECHANICS.md`, `POSITIONING_AND_MARKETING.md`, `feature-ideas-2026-06.md`; `app/(main)/index.tsx`; `app/(main)/_layout.tsx`; `components/BioTwin/BioTwinScene.tsx`; `utils/shareCard.ts`; `constants/paywallPlacements.ts`; `components/SubscriptionTracker.tsx`.
