# The iOS app playbook applied to I Don't Vape (2026-12-01)

The playbook is `ai-brain/knowledge/reference/research/ios-app-playbook/PLAYBOOK.md`. Finding IDs (F01...) and rule
numbers (R1...) point there. This file keeps the owner's decisions from `docs/REMAKE_PLAN.md`:

- the cloud character as hero, in the 3D dusk-scene look
- 72 free hours, then a hard paywall at $7.99 a month or $49.99 a year
- a sourced health timeline
- no made-up percentages

Code read on `dev` at `dcb9c67`. The live Superwall paywall was **not** read for this file: every paywall point
below says "verify in dashboard".

## 0. The bottleneck, stated plainly

**Polish is not the bottleneck. The app has never reached a stranger.**

- Version 1.0 has been rejected under guideline 3.1.2 since 2026-02-10 and was never resubmitted.
- The external TestFlight group is waiting on Beta App Review contact details.
- There is no user data at all.

The evidence says that is where new apps die:

- 32 of 100 independent builders report no users after launch (F01).
- Our own record: 17 slideshow redesigns that were never posted (F33).
- Two full remakes of this app's look in a week (REMAKE_PLAN §8).

No change below is worth delaying submission by more than about 2 days.

**What only Jakub can do (gates, in order):**

1. Give the Beta App Review contact details, so the "Quitters beta" public link works and the 10 testers can start.
2. Say go on App Store submission of the remade build. Run `scripts/check-legal-links.sh` before submitting.
3. OK the keyword-field fix in `docs/store/listing-and-paywall-2026-11.md` (aso §6). It is free and takes 2 minutes.
4. Make the money calls in §4 (what stays free after the wall, price framing).
5. Use a TikTok Personal account on his phone, about 2-3 minutes a post (§5).

## 1. Identity

**Who the user is.** A daily vaper, mostly 18-30, who has tried to stop before and is anxious about the next craving.

- Age and dependence: the vaping RCTs recruited 18-24-year-olds, 93% of them daily vapers (quit #1). Under-18s convert at about 1% and bring policy risk (builders #26), so the recommendation is adult-only copy and an 18+ store age rating (verify the current rating in App Store Connect; not checked here).
- They open quit apps for the counter, the money, encouragement and health progress, and leave over the paywall (F06, F22).
- They hate being reset to zero (F10). Some vape at night: half of Molt's retained users were active 1-4 AM (builders #2, n=47, single source).

**The job the app does.** Get me through the next craving, and show me that it is adding up (F06, F13).

**The one-sentence promise.** _"Get through today's cravings and watch the vape-free days add up: a slip never wipes them."_

- It builds on the current line, "Quit vaping, one craving at a time".
- It adds the forgiveness no quit app in the teardown advertises (F10; teardowns §3: every quit app studied resets the streak).

**Mission.** Help people who vape stay off it one day at a time, honestly. Every health line has a source, there is no shame, and the moment of need is never paywalled (F12, F22, quit Part 3).

**The feeling.** Calm, safe, and someone on your side at night.

- The dusk scene and soft cloud carry it.
- Reviewers praise "like a conversation between friends" (Escape the Vape) and "staying current without shame" (Smoke Free) (quit Part 2).
- Apple's WWDC26 advice is to pick one emotion and carry it everywhere (F39).
- Not hype, and no confetti for its own sake (F14 counter).

## 2. The daily loop

Today the home screen mostly _displays_ state. The hero, the three rings, "Next up" and the stage card all change
with time alone. The only daily act, "How was today?", sits fourth on the scroll and is optional. That is the "just
sits there" feeling, and it matches the one thing every winner has that we lack: a daily act with fresh content
(F09; teardowns §4).

### The loop: what the user does each day

1. **Open, then commit to today (one tap).** A card under the hero reads: "Today I'm not vaping. [I'm in]".
   - Basis: F15 (a commitment step lifts return; Duolingo's wager gave D7 +14%) and I Am Sober's and QUITTR's daily pledge.
2. **Get today's step (about 30 seconds).** One short coping skill a day for the first 21 days.
   - Examples: ride the urge for 3 minutes; plan your after-meal moment; what to say when offered one.
   - Each step is written in our own words, with a source link (NCI/Smokefree.gov tips, HSE, iCanQuit's acceptance approach).
   - Basis: F12 (coping content is the active ingredient of the only proven vaping program; "strategies new to me" was its top-rated part), F13, F09 (fresh content).
3. **Close the day in the evening (two taps).**
   - First question: "Vape-free today? Yes / I slipped", so logging a slip becomes part of the routine, not a hidden action. Exhale and QUITTR open the check-in this way.
   - Then the two existing questions (cravings, mood). The day shows "closed".
   - Basis: F08 (small, real unit) and Bearable's "Mark Day Complete" end state (teardowns).
4. **Anytime: "I'm craving"** opens SOS, as now.

**Why they come back tomorrow:**

- a new step waits
- tomorrow's sourced stage is announced (the line uses only the stage titles in `constants/timeline.ts`, no new day-by-day withdrawal claims)
- the evening close
- a sky that fills up (next section)

Days 1-7 get the most attention, because that is where retention is decided (F07). Day 3 is when the wall arrives.

### The cloud's job: what the user causes in it

The scene is already decided: a soft 3D cloud on a rock under a dusk sky, with drifting stars. The proposal below
changes no art direction. It gives the stars and the cloud's expression a meaning. These are small look tweaks, so
Jakub sees screenshots before merge (studio rule on taste).

- **Each closed day and each craving beaten adds a star to the sky.**
  - Today `CloudHero.tsx` draws 4 fixed twinkling stars. Instead, draw one per closed day or beaten craving, from seeded positions, capped for legibility.
  - A beaten craving lands as a brighter star with a short arc animation and a success haptic.
  - Basis: F16 (the user causes the change), F14 (celebrate at once), and the stored-value pattern (retention #10: Nir Eyal's "investment" step and Sweatcoin's growing balance).
- **Committing wakes the cloud.** The interim art has a sleeping face. "I'm in" switches it to an awake pose with a light settle animation. This needs one more pose from the owner's image edits (`docs/design/2026-11-looks/prompts.md`).
- **Stage images follow total vape-free days, not the current run.** A slip must never make the cloud regress (F10). The _health_ timeline correctly follows the current run, because nicotine clearing restarts with a slip, and it stays separate.
- **A slip never removes stars.** The cloud stays gentle and the copy turns restorative (F13). There is no "sad pet" punishment; there is no data that punishment retains better (retention, "Pet punishment").

### Slips

What exists already is right: the current run restarts, and total days and money stay. The `slip.tsx` "Stays /
Restarts" cards are good. What to change:

- **After a slip, the hero leads with the total.**
  - Show "12 vape-free days", then a smaller "current run: 3 hours".
  - Basis: reviewers rage at being shown zero, and QUITTR's post-mortem says resets drove people out (F10).
  - Add "X of the last 14 days vape-free" and the longest run to Progress. LifePilot and imperfectly.cc ran this rolling-window idea; it is untested, but cheap.
- **End the slip flow with one next step, not a dead end.** "What will you do next time [trigger]?", then one pick, then "Commit to tomorrow". Basis: F13 (Shiffman: restorative coping and confidence after a lapse matter). A one-tap confidence rating (1-5) is a later hypothesis (quit #17), not v1.

### Notifications (what, when, why)

The current set is in `utils/notifications.ts`:

- a daily "How was today?" at a fixed time
- a risk-window nudge 30 minutes before the craving window
- stage pushes from 24 h on
- day 7/30/90/365 anniversaries
- a 48 h inactivity push
- a 7-day reactivation push

The structure is sound. Changes:

| Notification        | When                                                                                                                                              | Content                                                                                                                                                                                                                                             | Why                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Close the day       | Evening, at the chosen time on day 1; later about 23.5 h after the last close (Duolingo's rule, single source, so test it against the fixed time) | "Vape-free today? Close the day and add your star."                                                                                                                                                                                                 | F11, F09; the timing is an open question                                    |
| Risk window         | 30 min before their window (exists)                                                                                                               | Their own reason plus one coping step, ≤ 20 words, never moralising                                                                                                                                                                                 | F12 (texts with content work); Molt's short personal nudges (single source) |
| Day 2 morning       | 08:00-09:00 on day 2                                                                                                                              | "Cravings are often strongest in the first few days. You have a plan: tap if one hits." (source: HSE, checked live 2026-12-01: "You may get the most cravings 2 to 3 days after you stop"; that page is about smoking, so the app cites it as such) | F07, F12                                                                    |
| Free window ending  | About hour 48                                                                                                                                     | "One free day left. Your days, stars and log stay either way."                                                                                                                                                                                      | F25 (surprise is hated), F22                                                |
| Stage / anniversary | As now                                                                                                                                            | Keep them; add the share card at day 1, 3, 7 and 30                                                                                                                                                                                                 | F14                                                                         |
| 48 h and 7 d away   | As now                                                                                                                                            | Keep the "totals still counted" tone; then stop (Duolingo stops practice reminders after 7 days away)                                                                                                                                               | F10; F13                                                                    |

- **Cap: 2 pushes a day at most** (protect the channel, articles #3).
- **Ask for permission right after the first completed action, and make sure that action happens on day 0.** Today the ask only appears after the first check-in, so a user who never checks in gets _no_ reminders at all. Move it to the end of onboarding: "Commit to today", then "Want a nudge tonight and before your craving time?" (F11; Calm's prompt after the first session got about 40% to opt in).

### Widget and Live Activity

- **Widget (later, not this pass):**
  - small: day count and the cloud
  - medium: adds an "I'm craving" button that deep-links to SOS (Apple HIG allows buttons)
  - lock screen: the day count
  - Promote it after the first day is closed, not in onboarding (F17; Duolingo's widget adoption rose only after an in-app prompt). Expect about 10% adoption.
  - It needs a native widget target, and there is none in `package.json`. That is a new dependency, so costly to undo.
- **Live Activity** for the 15-minute SOS timer only (Apple: Live Activities are for tasks with a start and an end). Later.

### Ranked by expected effect on day-1 and day-7 retention

1. Day-0 commit, then the permission ask at the end of onboarding, so everyone gets the evening nudge (F11, F15, F07).
2. The daily act on Today: commit, then the step, then close the day, above everything else (F09, F08, F12).
3. Instant reactions: a star, the cloud waking, a haptic (F14, F16).
4. Notification content and the day-2 push (F12, F07).
5. A total-first hero after a slip, plus a restorative next step (F10, F13).
6. Widget (F17), later.
7. One-to-one buddy ("someone you trust sees your day count"), later (F18). Not a public community: moderation risk (quit Part 3).

## 3. Screen by screen

### Today (`app/(main)/index.tsx`)

**Stays:**

- the "Free for N more days" pill
- the hero "I haven't vaped in / 12 days"
- `CloudHero`
- the "I'm craving" button
- the "I slipped" link

**Goes** (these elements "just sit there"):

- **The "days strong 12/14" ring.** It repeats the hero, and the "/14" target is arbitrary.
- **The "craving beaten 1/3" ring.** Its count moves into the sky (stars) and into one stat line.
- **The "Next up" card with the "46% there" bar.** It is a time-only percentage, a "clock in costume" (REMAKE_PLAN §2.2), and it duplicates the stage card. Merge both into one card: "Now: Resting heart rate dips · Next in 8 days: Sleep usually settles", which opens the sheet.

**Changes:**

- One quiet stat line under the cloud: "CZK 835 not spent · 4 cravings beaten". Keep the money goal ring in Progress.
- A new **Today card** directly under the hero and stat line, with three states: commit, today's step, close the day. When the day is closed it shows "Day closed. See you tomorrow" and tomorrow's stage line.
- The `WeekStrip` stays inside the Today card as "closed days".
- After a slip, the hero switches to total-first (§2).

### Check-in (`checkin.tsx`)

- Add "Vape-free today? Yes / I slipped" as the first question. "I slipped" routes to `slip.tsx` with the evening context.
- After saving, play the star animation on Today. Do not stay on a "Saved" sheet.
- The reminder ask moves to the end of onboarding; keep this one as a fallback for anyone who skipped it.

### SOS (`sos.tsx`)

**Stays:**

- "You said" first
- the breather
- the 15:00 countdown
- what worked last time
- "I made it" / "I slipped"

**Changes:**

- **One line that teaches riding the urge** rather than only waiting: "Notice where you feel it. It rises, peaks and falls. You don't have to act on it." Basis: F13, iCanQuit.
- **Fix the claim line** (§7). The current text, "A craving usually passes in 3 to 5 minutes. Stay with this for 15.", is backed by HSE but written for smokers. Make it "Most cravings pass within minutes (HSE). Stay with this for 15." and show the source.
- **After "I made it", ask one question: "Plan for next time?"** Pick the trigger and what you'll do. This is Flamy's "emergency setup" (teardowns).
- **SOS must stay usable after the wall.** That is the owner's call, see §4.

### Slip (`slip.tsx`)

Keep the screen. Change only the ending: one "next time" pick, then "Commit to tomorrow" (§2). The copy is already no-shame.

### Progress (`progress.tsx`)

- Add the longest run and "X of the last 14 days vape-free" to the stat tiles (F10).
- The share card opens itself at day 1, 3, 7 and 30, besides staying on demand (F14; Duolingo's milestone share card).
- The cravings chart stays: it is real data.

### Onboarding (`app/onboarding/*`)

Five questions is right for a 72h-free app. There is no price at the end to sell, so the long-onboarding argument
in F28 does not apply. Changes:

- The "puffs per day" question already decided (REMAKE_PLAN §8).
- A last step: "Commit to today" (F15). Then the reminder permission ask, with the evening time and the risk window pre-filled from their answers. The schedule is set for them, the way Opal auto-creates a blocking schedule (founders #7).
- The welcome screen states "3 days free, then $7.99/month or $49.99/year" under the Start button. Its copy already says "You still have about 1 day free..." in one state; make the price explicit (F22: no one should feel baited).

### Paywall timing and copy (Superwall `onboarding` placement; **verify in dashboard**)

- **When:** at hour 72, but never while SOS or the slip flow is open. If the timer runs out mid-SOS, show the wall after the user leaves SOS.
- **Headline** stays "Keep your quit going".
- **Subhead** uses their own numbers: "You've stayed off it N days and kept CZK X. Everything you logged stays."
- **Price line** compares with the habit, not with other apps: "$49.99 a year, about N days of what you used to spend on vapes."
  - N comes from the weekly spend they entered, passed as a Superwall user attribute.
  - Basis: F26 (Kwit's "less than a couple of packs"; Unchaind's per-day prices) and F22, which defuses "tells you you save then charges you".
- **Yearly preselected** (F24). Verify the current template does this.
- **Footer:** "I'm craving stays free" if the owner agrees (§4).
- Restore, Terms, Privacy and the renewal line stay (3.1.2).

## 4. Monetization: is 72 hours then a hard wall right?

**What the evidence says:**

- Charging early earns far more per install at the median, and payers stay as long (F21, vendor data, selection-biased).
- In quit apps, the paywall is the top reason for 1-2 star reviews, worst when it hits crisis help (F22).
- Ratings drive search rank (F29), and this app has 0 ratings.
- No studied app uses a timed free window (F27), so 72 hours is neither supported nor contradicted.
- 72 hours also lands right after the usual withdrawal peak on days 1-2. That is when users have the most to lose, and when anyone who slipped feels worst.

**Recommendation (owner's call: money).**

1. **Keep the 72-hour free start and the wall for launch.** Nothing in the evidence says to delay revenue, and the decision is already made.
2. **Keep "I'm craving" (SOS) and the plain day counter free forever after the wall.** Basis: R7, F22, F13. It costs little: SOS is not what people pay for in the reviews; they pay for progress, the chart and the timeline. It protects ratings, and it removes the "pay while relapsing" attack.
   - Code: allow `/sos` in `shouldRedirectToGate` (`utils/paywallGate.ts`) and update `tests/paywallGate.test.ts`.
   - A widget or notification deep link to SOS must then land in SOS, not on the wall.
   - Reversible, but it is a money decision.
3. **Frame the price against their own vape spend and preselect yearly** (§3; F24, F26).
4. **Tell them before the wall** (the hour-48 notification and the pill; F25).
5. **Keep $7.99 / $49.99.** It sits inside the H&F band ($9.99 and $39.94 medians; quit apps $35-50 a year; F23). The evidence on lower prices for addiction apps is held: both directions are founder claims.
6. **First tests, once there is traffic** (about 200 wall views per arm):
   - 72 hours vs a 7-day free window (5-9 day trials convert best at the median, F25)
   - later, a lifetime option (Puff Count sells $199 lifetime; Reddit tests in profitable §2c)

**Named risk: guideline 3.1.1 (time-limited free access) could draw an App Review objection.** The fallback is
already written in REMAKE_PLAN §8: a StoreKit introductory free trial on the subscriptions, with the wall on first launch.

## 5. Distribution: the first 30 days

**Before any polish matters:**

- The build has to be live: the §0 gates.
- Analytics events have to exist for the funnel: install, onboarding step, commit, day closed, SOS opened and finished, wall shown, purchase (F41).
- PostHog is wired; check that the new events (commit, day closed) are added with the build.

| When      | Channel                      | Action                                                                                                                                                                                                                                                                                                                                                                                                                                | Target (hypothesis, not forecast)                                                                    |
| --------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Day 0     | TestFlight external          | 10 vapers via the public link (people he knows; r/QuitVaping only with mod approval, F34)                                                                                                                                                                                                                                                                                                                                             | 10 testers; read their D2 and D7 opens                                                               |
| Day 0-3   | App Store                    | Resubmit; keyword field fix; 6 screenshots from aso §5 (craving flow first, no vapes or smoke); rating prompt in the build (F29-F31)                                                                                                                                                                                                                                                                                                  | Approved within 7 days                                                                               |
| Week 1    | Apple Ads                    | The free $100 credit only, exact keywords, plus the Apple Ads API popularity query for the 30 candidate terms (F35)                                                                                                                                                                                                                                                                                                                   | 20-40 installs; if 0 payers, spend nothing more                                                      |
| Weeks 1-4 | TikTok / Reels / Shorts      | One honest Personal account; 1 post a day (30 posts) on the `tiktok-production` pipeline. Formats: the sourced "what happens 1 day, 3 days, 2 weeks after your last vape" list with cloud art; "what vaping costs you a year" with believable numbers; a POV story with the counter at the turning point. Concepts approved by Jakub before render; 2 review rounds max (F33). Never show vaping (F37). A tagged `ct=` link per post. | Median ≥ 300 views; ≥ 2 posts ≥ 10K; ≥ 100K total views, so 50-200 installs at 0.5-2 per 1,000 (F32) |
| Weeks 2-3 | Reddit                       | One builder-story post in r/SideProject or r/AppBusiness (rules read first, link only in a comment); nothing promotional in recovery subs (F34)                                                                                                                                                                                                                                                                                       | ≥ 10K views; 50-100 installs; 20 feedback comments                                                   |
| Weeks 2-4 | Creators (Jakub's OK: money) | 5 micro-creators (5-40K followers) found by search, $20-30 test plus view bonuses, ≤ $250 in total (F36)                                                                                                                                                                                                                                                                                                                              | ≥ 1 video ≥ 20K views; ≤ $2 per install, else stop                                                   |
| Day 30    | Readout                      | Installs by `ct=` source; funnel from PostHog                                                                                                                                                                                                                                                                                                                                                                                         | see below                                                                                            |

**Targets for day 30 after going live:**

- **300 installs**
- **D1 ≥ 35%**, **D7 ≥ 15%** (realistic against F19: solo apps 7-25% week-1; a16z "OK" D1 50%)
- **≥ 50% of new users commit on day 0**
- **≥ 40% close at least 4 of their first 7 days**
- **≥ 5% of users who reach the wall pay**
- **≥ 10 ratings at ≥ 4.5**

**Stop rule** (REMAKE_PLAN §4): fewer than 100 downloads or zero paying users after 30 days means the app is parked.

## 6. Build order

Reversible/local means: undo in a commit, nothing outside the app changes. Costly to undo means: a new dependency,
a persisted schema, a money or store decision, or a native target. These need a short decision in the PR, and
Jakub's OK where they touch money.

### One polish pass (about 1-2 days of Claude work; then submit)

**Cut line:** the pass is items 1-5, with steps written for days 1-7 only. Items 6 and 9 ride along only if the pass is already done; item 7 is next (new dependency); item 8 waits for Jakub's money OK.

| #   | Item                                                                                                                                                                      | Files                                                                                             | Findings           | Kind                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------ | -------------------------------------------------------------------------------- |
| 1   | Onboarding ends with "Commit to today", then the reminder ask with the schedule pre-filled                                                                                | `app/onboarding/*`, `checkin.tsx` (fallback ask), `store/settingsStore.ts`                        | F11, F15, F07      | Reversible/local                                                                 |
| 2   | Today card: commit, then today's step, then close the day; a `commit` log entry; the first 7 days of steps written and sourced (days 8-21 later)                          | `index.tsx`, new `components/today/TodayCard.tsx`, `store/logsStore.ts`, new `constants/steps.ts` | F09, F08, F12, F13 | Additive persisted log type: low cost, but a schema change, so note it in the PR |
| 3   | Sky stars from closed days and beaten cravings; a success haptic; the cloud wakes on commit (needs one more pose image from Jakub's edits); stage art keyed to total days | `components/today/CloudHero.tsx`                                                                  | F16, F14, F10      | Reversible/local; a look tweak, so screenshots to Jakub before merge             |
| 4   | Notification copy and schedule: day-2 morning, risk-window with their reason plus a step, hour-48 "one free day left", cap of 2 a day                                     | `utils/notifications.ts`, `tests/notifications.test.ts`                                           | F12, F11, F25      | Reversible/local                                                                 |
| 5   | Total-first hero after a slip; the slip flow ends with a next-time pick and "Commit to tomorrow"                                                                          | `index.tsx`, `slip.tsx`                                                                           | F10, F13           | Reversible/local                                                                 |
| 6   | Remove the duplicate "Next up" bar and two of the rings; one stat line; merge the stage card                                                                              | `index.tsx`                                                                                       | F09, F40           | Reversible/local                                                                 |
| 7   | Rating prompt after the first craving beaten or the day-3 close, never at the wall or after a slip                                                                        | `sos.tsx`, Today card; `expo-store-review` (not in `package.json`)                                | F30, F29           | New first-party Expo dependency: costly-to-undo tier, decision in PR             |
| 8   | SOS reachable after the wall (only on Jakub's OK)                                                                                                                         | `utils/paywallGate.ts`, `tests/paywallGate.test.ts`                                               | F22, R7            | Money decision; code reversible                                                  |
| 9   | SOS claim line with its source; the "ride the urge" line                                                                                                                  | `sos.tsx`                                                                                         | F13, §7            | Reversible/local                                                                 |

Done means:

- `pnpm lint`, `pnpm test` and `tsc` pass.
- Screens checked in the simulator, one simulator only.
- A fresh reviewer agent has read the diff.
- Screenshots shown to Jakub.
- Then the build goes to TestFlight and the submission gate.

### Later (after there are users and a D7 number)

| Item                                                                        | Findings                                | Kind                                                                            |
| --------------------------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------- |
| Home and lock-screen widget with the SOS button; promoted after day 1       | F17                                     | New native target and dependency: costly to undo                                |
| Live Activity for the SOS timer                                             | F17 (Apple)                             | Native target: costly to undo                                                   |
| Steps for days 8-21, then a weekly step                                     | F12, F09                                | Content, reversible                                                             |
| Paywall price framing with the spend attribute; yearly preselected          | F26, F24                                | Superwall dashboard: money, Jakub's OK; verify the live config before and after |
| One-to-one buddy who sees only the day count                                | F18                                     | New feature with privacy design: costly                                         |
| 72h vs 7-day window test; lifetime plan test                                | F25, F27                                | Money, needs volume                                                             |
| Cut-down mode (daily puff limit stepping down) for people not ready to stop | quit Part 3 (53 mentions); founders #14 | New mode: costly                                                                |
| A confidence tap (1-5) in the check-in as a relapse-risk signal             | quit #16-17 (hypothesis)                | Reversible                                                                      |

## 7. Claims the app must not make

From quit Part 3, checked against the current copy:

- **No quit rate and no "helps you quit".** Apps vs minimal support: RR 1.00 (Cochrane). Smoke Free, when merely offered: RR 0.97. The proven effect belongs to text programs, not to this app (F12, F20). No "clinically proven", no "#1", no "doctor approved" (guideline 2.3.7, 1.4.1).
- **Craving length.** "3 to 5 minutes" may be quoted only with HSE as the source, as guidance for people quitting nicotine (it is written for smokers; checked live 2026-12-01).
  - Current SOS copy: "A craving usually passes in 3 to 5 minutes": add the source.
  - The listing says the same: add "(HSE)" or soften it to "within minutes".
  - The 15-minute timer is our choice. Never say "cravings pass in 15 minutes".
- **Withdrawal timing.** The day-1-2 peak and the 6-day heart-rate stage come from **one study of 109 daily vapers who were former smokers** (Hughes 2020).
  - `constants/timeline.ts` says "In a study of daily vapers who stopped". Add "(former smokers, 109 people)".
  - Do not add more day-by-day vaping withdrawal claims.
- **No smoking-only claims.** No carbon monoxide, cancer risk or the WHO smoking timeline. A vape burns nothing (the `timeline.ts` header rule already says this).
- **No health percentages, "lung health", or organ healing scores** (REMAKE_PLAN §2).
- **"Money saved" is not an incentive and not a proven quit aid.** Cochrane's incentives are paid rewards (quit #22). Money saved is the user's own estimate; say "not spent, based on what you told us".
- **No proven-mechanism claims** for identity ("become an ex-vaper": n=10), mindfulness or breathing (Cochrane inconclusive), or shame avoidance (guilt did not predict relapse). Breathing is "something to do", not treatment.
- **Nothing about nicotine pouches** working or their withdrawal. There are no trials.
- **No "most users quit"** from 5-star reviews (survivors).
- **No first-person story in TikTok content** unless it is true for Jakub. No AI people. No vaping shown (F33, F37).
- **Keep the wellness disclaimer:** "This app gives general wellness information, not medical advice."
