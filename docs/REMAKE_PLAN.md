# I Don't Vape: remake plan (2026-11-28)

Supersedes the schedules in `30-day-revenue-strategy.md`, `30_DAY_EXECUTION_PLAYBOOK.md` and
`market-research-and-gtm-plan.md` (their windows passed in June and August). Their research
and the positioning in `POSITIONING_AND_MARKETING.md` stay valid unless this file says otherwise.

Status (2026-11-29): **built on `feat/remake`; owner said "do the whole plan end to end, don't wait".**
App Store submission, beta review and posting stay the owner's call. Progress log at the end (section 8).

## 1. Where the app stands (checked 2026-11-28)

| Fact                                                                 | Source                                                |
| -------------------------------------------------------------------- | ----------------------------------------------------- |
| App Store version 1.0 is still `REJECTED` (Guideline 3.1.2, Feb 10)  | App Store Connect API, app `6758719302`               |
| Never resubmitted; the newest TestFlight build (10, Aug 1) expired   | App Store Connect API                                 |
| No stranger has ever used the app; no funnel data exists             | no live build since Aug 1; "10 vapers" test never run |
| 132 commits, about 5,000 lines of plans and research, 94 logic tests | `git log`, `docs/`, `tests/`                          |

The Jun to Aug work fixed compliance and paywall mechanics. It never changed what a user sees
or put the app in front of one.

## 2. What is wrong with the product

Seen in the store screenshots still attached to the rejected version (Feb build) and confirmed
by a read of every screen on `dev`. The current build has not been seen running: there is no
build on this machine and the TestFlight ones expired. Phase 0 fixes that.

1. **The hero does not deliver the promise.** The listing sells a "gorgeous 3D holographic
   Bio-Twin". The app draws flat SVG line art, about 20 paths per organ.
2. **The numbers are a clock in costume.** Every percentage is a formula on hours since quit
   (`utils/recoveryCalculator.ts`). Nothing is measured or entered. The store screenshot shows
   "81% heart recovery" after 18 hours. The daily "scan" is a 3 second animation that takes no
   input and can only report improvement.
3. **Health claims are weak.** Sources are smoking pages (NHS, CDC, AHA); the carbon monoxide
   claims do not apply to vaping; most organ facts have no source (`constants/organData.ts`).
   This is a trust problem and an App Review risk.
4. **Money saved is invented.** Fixed at $0.02 per puff, USD only. The user is never asked what
   they spend (`store/userStore.ts`).
5. **It collects things and throws them away.** The "why are you quitting" note is promised as
   "future-you reads this" and never shown. Onboarding triggers are never used.
6. **Relapse contradicts the positioning.** "Honest about relapse, no shame" is a stated pillar;
   the slip flow resets the clock and the streak to zero, behind a hidden long-press.
7. **Sci-fi jargon instead of plain words.** "CREDITS SAVED", "PURGING...", "REPAIR SEQUENCE
   INITIATED", milestone celebration titled with an internal code ("BP", "O2").
8. **The paywall meets the user before the product does.** Hard wall, no trial, right after a
   founder note that calls other apps a "money grab". Notification permission is asked before
   the wall, so people who do not pay get the full reminder schedule and every tap lands on the
   wall. Outside the paywall itself (which has Restore), Restore Purchases is only reachable
   from an error screen.
9. **Table stakes are missing.** No widget, no lock screen presence, no backdated quit date, no
   profile edit, no rating prompt, English and USD only.

Seen running in the simulator, 2026-11-29 (screens in `.build-logs/before/`, gitignored):

- **Blocker, fixed:** on the "Why are you quitting?" step the keyboard covered Next and
  could not be closed, so nobody could finish onboarding on an iPhone 13-size screen.
  Fixed in build 12.
- The founder note signs as "Yakub"; his name is Jakub. About 12 seconds of typing before
  the first tap.
- "~1 disposable/day" for 100 puffs is wrong (disposables hold hundreds to thousands).
- Day 0, 0 minutes after quitting: "58% heart recovery, 58% lung recovery".
- "CO levels dropping" on the dashboard; vaping produces no carbon monoxide.
- The calibration figure is a stick figure.

What is good and stays: the Expo shell (Superwall gate, PostHog funnel, consent, notifications,
streak logic, share card, 94 tests), the SOS breathing flow, the founder story.

## 3. The market, re-checked

iTunes lookup, US store, 2026-11-28:

| App                    | Released | Ratings | Model                               |
| ---------------------- | -------- | ------- | ----------------------------------- |
| Quit Vaping (Kopp)     | 2019     | 11,691  | freemium, about $100/yr coach       |
| Escape the Vape        | 2019     | 1,970   | freemium                            |
| Exhale                 | Mar 2026 | 318     | subscription, weekly/monthly/annual |
| KICK THE NIC           | 2024     | 17      |                                     |
| Vape Quittr            | Sep 2025 | 15      |                                     |
| QUIT: Vaping           | Jan 2026 | 8       | hard paywall                        |
| Vapover                | Jan 2026 | 5       |                                     |
| Clearer                | Jun 2026 | 1       |                                     |
| Pipsprout, QuitVape, … | 2026     | 0       |                                     |

Reading:

- About ten new quit-vaping apps shipped in the last year. One (Exhale) has traction. Shipping
  an app is not what sells here; being seen is.
- AppGoblin puts the seven-year category leader under $10k a month (a third-party bucket, not
  a measured figure). A newcomer that works should expect hundreds of dollars a month, not
  thousands. This is a side bet.
- Not checked: how Exhale got its installs.

### Phase 0 findings (2026-11-29)

Prices, from each app's US App Store page and, for this app, the App Store Connect API:

| App                     | Monthly         | Yearly           | Other                      |
| ----------------------- | --------------- | ---------------- | -------------------------- |
| **I Don't Vape (live)** | **$7.99**       | **$49.99**       | no trial                   |
| Exhale                  | $9.99 to $12.99 | $24.99 to $49.99 | $4.99 weekly; hard paywall |
| Quit Vaping (Kopp)      | $19.99          | $99.99           | 6 months $64.99; freemium  |

What users say (newest 50 Kopp reviews, newest 6 Exhale reviews, US store RSS):

- The loudest complaint in both: **paying before seeing anything**, and "it tells you how
  much you save, then charges you". Kopp: 16 of 50 recent reviews are one star, about half
  of those on price or paywall, most of the rest on a crashing update.
- Exhale has a hard paywall and still reached 318 ratings in nine months, so a hard wall is
  not fatal; its one-star reviews are about the wall and screens stuck after paying.
- Praise goes to: seeing progress day by day, the community, encouragement messages, and
  "for free". A wrong relapse reset ("it said I caved... and reset my progress") makes people
  sad and angry.

r/QuitVaping (live rules and newest posts, `reddit` command):

- Rule 4 bans advertising. An indie quit app post on 2026-11-28 was removed by the mods 17
  minutes after posting ("without moderator approval"). Three indie quit apps posted there
  in five days; two of them are free forever. Recruitment there needs mod approval first.

What this changes: the 72-hour free start in Phase 3 now has user evidence behind it, and
"free for life" competitors on Reddit mean the paid app has to show its value before asking.

## 4. The remake

Keep the shell. Remake the three things a stranger meets: the first minute, the daily reason
to open, and the picture worth sharing. No rewrite to SwiftUI: the shell is the working half,
and a rewrite would repeat the 2026 pattern of building instead of shipping.

One sentence for the product: **the honest quit-vaping app that shows what is healing today
and gets you through the next craving.**

### Phase 0: see it and measure it (1 day)

- EAS build to TestFlight and to the owner's phone; screenshot every screen as the "before".
- PostHog and Superwall: skipped. No build has been live since Aug 1 and the app never
  reached the store, so there is no real-user data to read.
- Tear down Exhale and Quit Vaping (Kopp): onboarding, wall, price, first week of notifications.
- Recruit 10 real vapers for TestFlight now (people he knows; r/QuitVaping only after mod
  approval, draft in `docs/outreach/2026-11-tester-recruitment.md`). They test every phase.
  This is the step skipped since June; it starts on day 1 and runs alongside the build.

Phase 0 status (2026-11-29):

- Build 11 (current `dev` code) is on TestFlight for the internal team, so the owner can
  update it on his phone now.
- External group "Quitters beta" exists with a 30-person public link, build 11 attached.
  The link only works after Beta App Review, which needs the owner's review contact details
  (name, phone, email) and a beta description.
  Owner said "not yet" to submitting it (2026-11-29); held until he says go.
- Simulator loop: `eas build --profile simulator` + `.env.local` with
  `EXPO_PUBLIC_DEV_SKIP_PAYWALL=1` + Metro. Installed and connected; driving it needs the
  owner to grant the simulator panel access once. The "before" screenshots wait on that.

### Phase 1: the honest core (about 1 week)

- Onboarding down to 5 screens: quit date (can be in the past), what you vape and how much,
  what it costs you per week in your currency, why you are quitting, when cravings hit.
- Fake scan out. A 10 second daily check-in in: cravings today, mood, slipped or not. This is
  real data, so the app can show a real chart (cravings falling) and real patterns.
- Percentages out. A cited recovery timeline in: what is happening in the body now, what is
  next, each with a vaping-specific source or removed.
- Real money: from the spend they entered, in their currency, with a goal.
- SOS becomes the best screen in the app: their own "why" shown first, then breathing, the
  15 minute timer, and what worked last time.
- Slip flow visible, and a slip does not wipe history: the clean-time clock restarts, total
  vape-free days and money stay.
- Plain words everywhere. Jargon removed.
- Profile editable. Rating prompt after a milestone. Restore Purchases in Settings.

### Phase 2: the picture worth sharing (about 1 week) — _look is the owner's call_

- Prototype two or three hero looks and show screenshots before building: (a) real 3D lungs
  that clear from dark to clean over days, (b) a pre-rendered or Rive animation of the same,
  (c) no body at all, a bold typographic day counter. Pick by what stops a thumb in a
  2 second TikTok clip. A 3D engine is a new dependency: decision written in the PR.
- Share card rebuilt around the chosen hero.
- Home screen widget and lock screen widget (days, money). Live Activity for the SOS timer.

### Phase 3: the wall and the store (about 3 days) — _money and submit are the owner's call_

- Recommended wall: everything free for the first 72 hours, wall on day 3. Those are the
  hardest days of quitting, and by day 3 the user has their own data to lose. No Apple
  auto-charge trial, so it keeps the June 30 "no 7-day trial" decision but replaces "wall
  right after calibration". Nobody has ever reached either wall, so this is a judgement, not
  data; Superwall can A/B it against the hard wall once there is traffic.
- Notification permission asked after the first check-in, not before the wall.
- Prices: keep the live $7.99 a month and $49.99 a year. They already sit below Exhale and
  Kopp; what reviews punish is paying before seeing value, which the free 72 hours answers.
  Changing price is the owner's call.
- Listing: captioned screenshots, a 15 second preview video, description that matches the
  build. Run `scripts/check-legal-links.sh`, check the layout on an iPad-size screen.
- Submit for review: owner taps submit.

### Phase 4: selling (starts in Phase 0, never stops)

- The 10 testers: watch who opens on day 2 and day 7, ask what they would pay.
- TikTok slideshows on the same pipeline as Sleep Like CEO, hero visual first.
- One honest founder post in r/QuitVaping once the app is live, with mod approval first.
- Stop rule: 30 days after going live, fewer than 100 downloads or zero paying users means
  the app is parked for good and the shell is reused elsewhere.

## 5. What can break it midway

| Risk                                                              | Plan                                                                  |
| ----------------------------------------------------------------- | --------------------------------------------------------------------- |
| Apple rejects again (3.1.2, health claims, iPad layout)           | Reference note `app-store-connect`, legal link script, cited claims   |
| A build without the Superwall key locks everyone out (2026-07-31) | The build guard in `app.config.ts` stays; smoke test every TestFlight |
| The wall and prices live in the Superwall dashboard, not in code  | Read the live config through the API before and after each change     |
| 3D hero is slow or drains battery                                 | Prototype on a real phone first; option (b) or (c) as fallback        |
| Testing on a device needs the owner's phone on a cable            | TestFlight for everything that does not need a debugger               |
| Scope creep into the 13 ideas in `feature-ideas-2026-06.md`       | Only what is listed in this file gets built                           |
| Building replaces selling again                                   | Tester recruitment is Phase 0, and the stop rule is written above     |

## 6. Wiring

EAS cloud builds to TestFlight; PostHog for the funnel (install, onboarding step, wall shown,
purchase); Superwall for the wall and A/B tests; Cloudflare (static assets) for the legal pages. Progress and
screenshots are reported in the working chat.

## 7. Remake design (2026-11-29, owner: "do the whole plan end to end, don't wait")

App Store submission still needs the owner's explicit go (studio rule); everything else runs.

**Screens**

| Screen         | What it does                                                                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Welcome        | Short founder note signed Jakub, one Start button, no typing delay                                                                                            |
| Onboarding (5) | Last vape (now / earlier, can backdate) · weekly spend in local currency · why you quit (Done key) · what pulls you back (triggers) · when cravings hit       |
| Today (home)   | Vape-free clock for the current run, money saved, "now in your body" (one sourced stage), daily check-in card, big "I'm craving" button                       |
| Progress       | Total vape-free days (never wiped by a slip), current and longest run, cravings per day chart from check-ins, money and goal, full sourced timeline, patterns |
| Log            | Check-ins, cravings beaten, slips; "I slipped" always visible                                                                                                 |
| SOS            | Their own "why" first, breathing, a real 15 minute countdown, what worked last time, "I made it" / "I slipped"                                                |
| Slip           | No shame: current run restarts, total days and money stay; trigger + one line note                                                                            |
| Settings       | Edit last vape date, spend, currency, why; reminders; analytics; Restore Purchases; legal; reset                                                              |

**Data** (one persisted user store, migrated from v0): `quitDate` (first attempt), `runStartDate`
(last slip or quit), `weeklySpend` + `currency`, `motivation`, `triggers`, `riskWindow`,
`onboardedAt`. Logs gain `checkIn` entries (cravings bucket, mood 1-5, slipped). Money saved =
daily spend x vape-free days (elapsed days minus slip days). Removed: damage score, organ
percentages, oxygen / toxin / neural meters, the scan and its streak, organ screens, Bio-Twin.

**Look**: calm and clean instead of sci-fi HUD. Dark, one accent, big numerals, plain words.
Hero = the day counter inside a slow breathing ring (cheap, honest, readable in a 2 second
clip). Pick reason: the 3D body promised a picture the data cannot back.

**Wall**: free for 72 hours after onboarding, then the existing Superwall `onboarding`
placement as a hard gate. Notification permission asked after the first check-in.

## 8. Progress log

2026-11-29

- App rebuilt to section 7: new screens, sourced timeline (`constants/timeline.ts`), check-ins,
  slips that keep totals, SOS plan, share card. Verified screen by screen in the iOS Simulator.
- Positioning change: the Bio-Twin / organ-healing pitch in `POSITIONING_AND_MARKETING.md` is
  retired. New line: "Quit vaping, one craving at a time." Older docs that sell Bio-Twin are
  history, not current copy.
- Wall decision change: the June 30 "hard wall right after calibration" is replaced by 72 free
  hours, then the hard `onboarding` gate. Risk: App Review guideline 3.1.1 describes free
  time-limited access for non-subscription apps; our length is stated up front on the welcome
  screen, the listing and the paywall. Fallback if review objects: a StoreKit introductory free
  trial on the subscriptions and the wall on first launch.
- Superwall: new paywall "Remake 2026-11" (copy in `docs/store/listing-and-paywall-2026-11.md`)
  gets 100% of campaign "Onboarding Hard Paywall"; "Example Paywall" stays at 0% for rollback.
  Rollback = Edit split back to Example 100%.
- App Store Connect: en-US subtitle, promotional text, keywords and description replaced on
  version 1.0 (state REJECTED, not resubmitted). Support URL is the site root; `/support` and
  `/terms` return 404 on the legal site.

2026-11-30

- Owner on the remade look: "templatish", not improved over the old one. The Phase 2 step
  (show 2-3 looks before building) had been skipped; done now with home screen mockups.
- Reference set (App Store, US): Finch, Sunflower, Sobo and Exhale win with a character;
  Opal (Apple Design Award) with dark glass; Nomo is the plain dark ring we had.
- Owner picks: **A (bright, friendly, cloud character) is the direction**; likes its personal
  tone and the cloud graphics. B (dark glass orb) "cool but not polished", the orb means nothing.
  The current dark look "not that bad, but templatish". C (cream, serif, arch) rejected outright.
- Next: refine A (cloud that changes with each stage; try a dark-mode version) before restyling
  every screen.
- **Parked idea, owner likes it ("super cool, we might switch to it"): the breath bubble.**
  Look B's glass orb, given a meaning: a glass bubble of your breath, full of grey smoke on
  day 1, thinner smoke at every stage, clear glass with light inside by day 90. Same stage
  story as the A cloud, in the premium dark-glass style (Opal). Candidate for a later switch,
  a premium theme, or the share card. Mockups: `docs/design/2026-11-looks/` (b-glass-orb.png is
  the orb before it had a meaning; a-day, a-night, a-cloud-stages are the current direction).
- Owner's own generated reference (`docs/design/2026-11-looks/ref-3d-night-owner.webp`): soft 3D
  fluffy cloud resting on a rock under a dusk sky. He is torn between it and the flat 2D cloud.
  Recommendation: the 3D scene as pre-rendered stage images (edits of the same image, prompts in
  `prompts.md`), animated lightly in the app (breathing, drifting stars); real data only.
- Owner idea: blend the app name into the counter ("I don't vape … for 12 days"). Native-English
  catch: "I don't vape for 12 days" reads as a plan, not a streak. Proposed wording: "I don't
  vape." then big "12 days" then "and counting". Awaiting his pick.
- Owner: "puffs avoided" is fine if onboarding asks puffs per day (an estimate from their own
  answer, like money). "Health gained" stays out (no basis). He wants real animation, so the
  hero likely gets rebuilt in code or as rendered loops, not static images. He also asks whether
  dropping the Bio-Twin was right; open question to him (cloud vs an honest 3D body/lungs that
  follows the research timeline, no scan and no percentages).
- **Decided 2026-11-30 (owner):** the cloud stays the hero (not the body); the 3D scene look from
  his reference wins over the flat 2D cartoon; he generates the 5 stage images from the edit
  prompts. Build order: home screen first, shown to him, then every other screen. Hero = stage
  image with light code animation (breathing, drifting stars); a puffs-per-day onboarding
  question feeds "puffs avoided".

2026-12-01 (branch `feat/daily-loop`, from `docs/PLAYBOOK_APPLIED.md` §6 items 1-6 and 9)

- **Decision change: the reminder ask moves back to the end of onboarding**, right after a
  new "Commit to today" step, with the schedule pre-filled from their answers (evening close,
  the heads-up before their craving window, one note before the free days end). Reason: with
  the ask after the first check-in, a user who never checked in got no reminders at all, and
  the evidence says ask right after the first completed action (playbook F11, F15). The
  original reason for moving it (§2 item 8: non-payers' reminders all landed on the wall) is
  now handled in the schedule itself: without an active subscription nothing is scheduled
  past the end of the 72 hour window, so no push ever lands on the wall; a purchase re-arms
  the full schedule (`utils/notificationPlan.ts`, `pushDeadline`). "Not now" keeps the first
  check-in's ask as the fallback.
- Notifications are now a rolling week of dated pushes, rebuilt on every open, capped at 2 a
  day; new: day-2 morning, hour-48 "one free day left", risk-window copy with one step (the
  user's reason stays off the lock screen for privacy).
- Today gets the daily loop (commit, today's step, close the day), stars for closed days and
  beaten cravings, a total-first hero after a slip, and loses the three rings and the "Next
  up" bar. Steps for days 1-7 are in `constants/steps.ts`, each with a quote checked live on
  smokefree.gov on 2026-12-01.
