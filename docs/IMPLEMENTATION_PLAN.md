# Implementation Plan — Code Changes from the Positioning Brief

This is the engineering-level translation of `POSITIONING_AND_MARKETING.md`. Tasks are ordered by leverage and grouped into shippable phases. Each task lists the exact files to touch, what to add, and how to verify.

## What's already built (do NOT rebuild)

Cross-checked the brief against actual code:

- ✅ **Relapse compassion flow** — `app/(main)/relapse.tsx` is a complete 3-step flow (trigger → journal → re-commit) with Superwall placement on 2nd+ relapse. `useUserStore.recordRelapse(context)` already accepts and persists context. `useLogsStore.addLog('relapse', ...)` already exists.
- ✅ **Pattern insights engine** — `utils/insights.ts` generates trigger / time-of-day / HALT / resistance-ratio insights with free vs. premium tiering. `components/Dashboard/InsightsCard.tsx` exists (untracked).
- ✅ **Widget payload layer** — `utils/widgetData.ts` defines a stable payload shape and `refreshWidget()` callsite. The native side is the only gap.
- ✅ **Quit Fund + Money Saved** — `QuitFundCard.tsx` and `getMoneySaved()` are wired.
- ✅ **Notifications bootstrap** — `utils/notificationBootstrap.ts` and `rescheduleAfterRelapse` are wired.
- ✅ **Milestone celebration animation** — three-phase (scan → repair → complete) animation with haptics.

The work below adds the _missing_ high-leverage pieces and wires the in-flight ones into the user flow.

---

## Phase 0 — Naming & branding decision (deferred — tracked in ClickUp)

**Status:** Not blocking engineering work. Filed as a follow-up in ClickUp (`Vape App Tasks` list). Decide before App Store submission, not before.

**Why it stopped being a gate:** the share card and any other user-visible brand string read from a single `BRAND_WORDMARK` constant in `constants/brand.ts` (default: `"I Don't Vape"`, matching `app.config.ts`). Renaming later = changing one constant + replacing one logo asset. Screenshots can be regenerated in an afternoon.

**Decision required (eventually):** full rename to "Bio-Twin" _or_ keep "I Don't Vape" with an App Store subtitle?

### Option A: Full rename to Bio-Twin

Files to change:

- `app.config.ts:7` — `name: IS_DEV ? 'Bio-Twin (Dev)' : 'Bio-Twin'`
- `app.config.ts:8` — `slug: 'biotwin'` (changing the slug invalidates the Expo project ID; coordinate with EAS)
- `app.config.ts:10` — keep version `1.0.0` (pre-launch, no migration concern)
- `app.config.ts:22,32` — bundle ID stays `com.ykbmrck.idontvape` to avoid resetting Apple/Google records _unless_ the rename happens before any TestFlight external testers are added. If renaming early enough, switch to `com.ykbmrck.biotwin` for clean ASO.
- `app.config.ts:14` — `scheme: 'biotwin'`
- `assets/images/icon.png`, `splash-icon.png`, `adaptive-icon.png` — new "Bio-Twin" mark
- Search-and-replace user-visible strings: search the codebase for the literal `I Don't Vape` and `iDontVape`. Onboarding copy in `app/onboarding/*.tsx` and any "Welcome to" copy needs review.
- Repo rename `iDontVapeApp` → `biotwin-app` (cosmetic; do last)
- README references and `docs/Concept.md` get a header note (don't rewrite — just note "branding evolved to Bio-Twin").

### Option B: Keep "I Don't Vape", improve App Store metadata only

No code changes. Just the App Store Connect listing:

- App Name: `I Don't Vape: Bio-Twin Quit`
- Subtitle: `See yourself heal.`
- Keywords: see brief §6.

**Recommendation:** Option A if no public TestFlight testers yet — clean break. Option B if you've already promoted "I Don't Vape" anywhere with retained users. Either way, the **product noun in user-facing copy should be "Bio-Twin"** — the visualization is named, the app is its delivery vehicle.

---

## Phase 1 — Pre-launch P0 (block public submission on these)

### Task 1.1 — Shareable Bio-Twin milestone card (highest leverage)

**Why:** Every user becomes an acquisition channel. This is the single highest-ROI feature for a pre-launch app.

**Scope:** Tapping "Share" after a milestone completes generates a 1080×1920 image (or 5s video) of the user's organ ring, stats, and tagline, and opens the native share sheet.

**Add dependency:**

- `react-native-view-shot` (most mature option for managed Expo workflow with `newArchEnabled: true` — verify compatibility with Expo SDK 54 first; fall back to `expo-media-library` + `react-native-skia` if VS issue arises)

**New files:**

- `constants/brand.ts` — single `BRAND_WORDMARK` string + footer URL constant. Default `"I Don't Vape"`. The naming decision (deferred to ClickUp) flips this in one edit.
- `components/Celebration/MilestoneShareCard.tsx` — pure visual composition for off-screen capture. Renders the organ ring, milestone name, days clean, money saved, and the `BRAND_WORDMARK` footer. Designed for 9:16 export, not the live screen.
- `utils/shareCard.ts` — exports `captureAndShare(ref): Promise<void>` wrapping `captureRef` + React Native `Share.share`. Handles Android URI scheme + iOS file paths.

**Modify:**

- `components/Celebration/MilestoneCelebration.tsx:181–197` — when `phase === 'complete'`, add a "Share" button next to the existing "CONTINUE" button. Render `MilestoneShareCard` in an off-screen `View` (position: absolute, opacity: 0, pointerEvents: 'none') with a `ref`, and pass that ref into `captureAndShare`.
- `store/userStore.ts` — add `incrementShareCount()` action and `shareCount: number` field, so we can track share rate (the brief's verification target #2).

**Acceptance:**

- Tapping Share on a milestone produces an image with the organ ring + correct stats + brand wordmark, openable in iMessage / Instagram / TikTok.
- Image renders correctly on iPhone SE (small) and iPhone 16 Pro Max (large).
- Capturing a milestone never crashes if the user denies share permissions.
- `shareCount` increments on success.

**Risks:** `react-native-view-shot` + new architecture. Test on a dev build before scaling out the design. If incompatible, fallback is Skia-based composition.

---

### Task 1.2 — Citation layer for health stats

**Why:** One Reddit comment of "this is fake science" can kill the brand. Pre-empt with cited sources on every claim.

**Scope:** Every milestone description and every dashboard stat gets a `(?)` icon → tappable → modal with cited sources (NHS, NIH, Mayo, peer-reviewed). Static data, no network calls.

**New files:**

- `constants/citations.ts` — keyed map: `Record<MilestoneId | StatId, Citation[]>` where `Citation = { source: string, url: string, summary: string }`. Pre-populate from existing `MILESTONES` in `constants/milestones.ts`.
- `components/ui/CitationModal.tsx` — bottom sheet modal listing sources with `expo-web-browser` for safe URL opening.
- `components/ui/CitationButton.tsx` — small `(?)` pressable used inline next to any cited stat.

**Modify:**

- `constants/milestones.ts` — augment `RecoveryMilestone` interface with optional `citationKey: string` field. Backfill the existing 17 milestones.
- `components/Dashboard/HealthMetricCard.tsx` — render `<CitationButton citationKey={...} />` in the corner.
- `components/Celebration/MilestoneCelebration.tsx` — add "Why this number?" link in the `complete` phase, below `milestoneDescription`.

**Acceptance:**

- Every dashboard health stat has a `(?)` button.
- Every milestone celebration shows a "Why this number?" link.
- Tapping it opens a modal with at least one credible source per claim.
- All cited URLs return 200 (one-time manual check before submission).

**Sources to use** (one-time research, ~3 hours):

- 20 min — NHS Stop Smoking: <https://www.nhs.uk/better-health/quit-smoking/>
- 1 hr — `cdc.gov/tobacco/`, `truthinitiative.org`, peer-reviewed PubMed for the harder claims (cilia regeneration timeline, nicotine receptor normalization)
- 1 hr — populate `citations.ts`

---

### Task 1.3 — Relapse flow wiring & visibility

**Why:** The flow exists but it's not yet a reachable route in the user journey. A relapse-vulnerable user must see "I had a slip" on the screen they open mid-relapse — that's SOS.

**Scope:** Verify routing, add the entry-point CTA, ensure Bio-Twin desaturates briefly post-relapse to honor the brand promise (the visual tells the truth).

**Verify (read-only first):**

- `app/_layout.tsx` — confirm `relapse` is a registered route in the stack.
- Actual reachability: any current screen calls `router.push('/(main)/relapse')`?

**Modify:**

- `app/(main)/sos.tsx` — add a discreet text link at the bottom of the SOS screen: `"Already vaped? You can still recover →"` that pushes to `/relapse`. Discreet because surfacing too prominently teaches users the path of least resistance, but it must exist.
- `app/(main)/index.tsx` (dashboard) — long-press on the days-clean number opens an action sheet with "I had a slip". Hidden gesture is intentional: dignity in failure.
- `components/BioTwin/BioTwinScene.tsx` — read `lastRelapseContext` from `userStore` and `lastVapeDate`. If relapse occurred within last 24h, briefly desaturate the wireframe with a slow fade-back (over 12–24h game time). This is the visual brand-promise: the body responded, and now it's recovering again.

**Acceptance:**

- From the SOS screen, a user can reach the relapse flow without an instruction.
- The dashboard surfaces the slip path via a non-prominent gesture.
- Post-relapse, the Bio-Twin shows a brief desaturated state visually (not just a number reset).

---

### Task 1.4 — Insights card wired into dashboard (low-effort, high-impact)

The engine and the card component both exist. Just confirm and ship.

**Verify / modify:**

- `app/(main)/index.tsx` — confirm `InsightsCard` is rendered. If not, add it below `HealthMetricCard`.
- `components/Dashboard/InsightsCard.tsx` (untracked) — confirm it calls `partitionInsights(generateInsights(logs))` and gates locked insights behind a Superwall `insights_locked` placement.

**Acceptance:**

- Once a user has 3+ tagged cravings, the dashboard shows their headline insight.
- Tapping the locked insights surface fires the paywall.

---

## Phase 2 — First 60 days post-launch (high leverage, medium effort)

### Task 2.1 — Apple HealthKit integration (deepest moat-deepener)

**Why:** Real biometrics make the Bio-Twin _true_, not modeled. Heart rate, HRV, and resting HR all measurably change post-quit. This is the move competitors can't copy quickly.

**Scope:** Read-only HealthKit integration that augments the Bio-Twin's heart visual and adds two new insights ("your resting HR dropped 4 bpm since quitting"). iOS first; Android Health Connect later.

**Add dependencies:**

- `@kingstinct/react-native-healthkit` (modern, Expo-config-plugin-supported, actively maintained)
- Requires `expo prebuild` (one-time eject of `ios/` directory) — NOT possible in Expo Go anymore. Already moving toward dev-client builds (`expo-dev-client` is in deps).

**New files:**

- `utils/healthKit.ts` — async wrappers for `requestAuthorization`, `getRestingHeartRate`, `getHeartRateVariability`, `getRestingHeartRateBaseline(beforeDate)`. All gated behind `Platform.OS === 'ios'` and `available()` check.
- `store/healthStore.ts` — Zustand store caching latest biometrics, last sync timestamp, and a baseline snapshot taken at quit-date. Persisted via the same async-storage adapter pattern.

**Modify:**

- `app.config.ts` — add HealthKit entitlements + `NSHealthShareUsageDescription` infoPlist string.
- `app/onboarding/*.tsx` — add a new step (between current calibration and dashboard land) that requests HealthKit. Skippable. Copy: "We'll watch your heart heal in real numbers." Adds to `useOnboardingStore`.
- `components/BioTwin/Heart.tsx` — read live HR from `healthStore`. Pulse animation timing matches real BPM when available; falls back to model otherwise.
- `utils/insights.ts` — add a `biometric-trend` insight type for resting-HR delta vs. quit-date baseline.

**Acceptance:**

- iOS user can grant HealthKit permission; Heart organ pulses at their actual heart rate.
- A new "Your resting heart rate is N bpm lower" insight surfaces after 7+ days of data.
- Android falls back to the modeled visualization with no errors.

**Risks:** Expo prebuild is one-way. Once ejected, you maintain the iOS project. Not a blocker but commits the project to dev-client builds permanently. (Already pointed that direction; not a regression.)

---

### Task 2.2 — Lock-screen widget (iOS first)

**Why:** Daily passive engagement; every screenshot is free advertising.

**Scope:** Single small widget showing days-clean + system-integrity ring. Live Activity for active scan sessions later.

**Pre-req:** Task 2.1 already runs `expo prebuild`, so iOS native is editable.

**Files (mostly native):**

- `ios/BioTwinWidget/` — new WidgetKit target in Xcode. Swift code reads from App Group `group.com.ykbmrck.idontvape.shared` UserDefaults.
- `utils/widgetData.ts` — already exists; replace the `writeWidgetPayload` no-op with a call to a new native module that writes to the App Group. Use `react-native-widget-extension` OR a hand-rolled `NativeModule` with `RCTBridgeModule`.
- `app/(main)/index.tsx`, `app/(main)/scan.tsx`, `app/(main)/sos.tsx`, `app/(main)/relapse.tsx` — add `useEffect(() => { refreshWidget() }, [...deps])` on focus / on key state changes. The callsite hook in `widgetData.ts` already documents this pattern.

**Acceptance:**

- After granting widget access, user can add the Bio-Twin widget to home / lock screen.
- Widget shows correct days-clean within 30s of the in-app value changing.
- After 24h of app inactivity, widget greys out using `updatedAt`.

---

### Task 2.3 — AI quit coach via Claude API

**Why:** Personal intervention beats canned breathing exercises. Differentiator vs. every other quit app's templated content.

**Scope:** A chat surface that knows the user's quit context, recent triggers, and time-of-day patterns. Available from the SOS screen as "Talk to coach" alongside breathing.

**Architecture decision:** The Claude API key cannot live on-device. Two options:

- **A.** Tiny Vercel/Cloudflare Worker proxy that holds the key + applies prompt caching. Recommended.
- **B.** Anthropic's hosted "Managed Agents" if available for this use case (check current API availability).

**Add dependencies:**

- `@anthropic-ai/sdk` only on the server. On-device, use `fetch` against the proxy.

**New files:**

- `app/(main)/coach.tsx` — chat UI; reuses input pattern from existing screens.
- `utils/aiCoach.ts` — system prompt builder + streaming fetch wrapper. The system prompt should pull from `userStore` (days clean, top trigger, current craving), `logsStore` (recent slip context), and use **prompt caching** on the user-history block to keep costs low.
- Backend: `api/coach.ts` (separate repo or Vercel functions sub-folder). Streams Claude responses via SSE.
- `constants/coachPrompts.ts` — system prompt template.

**Modify:**

- `app/(main)/sos.tsx` — add "Talk to coach" tile alongside breathing exercises.
- `store/settingsStore.ts` — add coach-message budget for non-paying users (e.g., 3 free messages, then paywall).

**Acceptance:**

- User in a craving moment can open the coach, send a message, and get a streaming reply within ~3s.
- Coach responses reference user's actual context ("I see you're 5 days clean and stress is your top trigger") — verifies prompt caching is working AND user data is being injected.
- Free users hit a 3-message daily soft cap that fires a Superwall placement.
- API key never appears in any client bundle (`grep "sk-ant" dist/`).

---

### Task 2.4 — Onboarding personalization v2

Feeds Tasks 2.1, 2.3, and the SOS interventions.

**Modify:**

- `app/onboarding/triggers.tsx` (new) — multi-select chips for primary triggers, persisted to `useOnboardingStore`.
- `app/onboarding/motivation.tsx` (new) — single free-text "Why are you quitting?" — quoted back to the user during cravings (powerful re-engagement).
- `app/onboarding/risk-window.tsx` (new) — time-of-day picker for "When are you most likely to vape?". Schedules a proactive notification 30 min before that window.
- `store/onboardingStore.ts` — extend with `triggers: CravingTrigger[]`, `motivation: string`, `riskWindow: { start: number, end: number }`.
- `store/userStore.ts` — extend `OnboardingData` to forward these. `completeOnboarding` persists them.
- `utils/notifications.ts` — add `scheduleRiskWindowNudge` that runs daily 30 min before the window.

**Acceptance:**

- New onboarding captures triggers, motivation, risk window in 3 additional taps.
- A user receives one daily "Stress hour incoming — open the app first" notification at the right time.
- Coach (Task 2.3) references the user's stated motivation back to them.

---

## Phase 3 — Month 3+ (only if Phase 1+2 metrics are green)

These are deferred until day-7 retention ≥40% and share rate ≥15% are verified. Don't pre-build.

- **Apple Watch companion** — scan from wrist, haptic on craving.
- **Streak freeze / forgiveness mechanic** — paid feature gating already pattern-supported via Superwall placements.
- **Anonymous accountability buddy** — matched by quit start date. Requires backend.
- **Spanish localization** — i18n via `expo-localization` + react-native-i18n. Low effort, high US-vape-demo coverage.

---

## Cross-cutting work (do alongside any phase)

### Telemetry — required for the brief's verification metrics

Without this, you cannot answer "is the wedge working?". Currently the codebase has zero analytics SDKs.

**Add dependency:** `posthog-react-native` (free tier covers pre-launch volume; supports product analytics + funnels + retention out-of-the-box).

**New files:**

- `utils/analytics.ts` — `track(event, props)` wrapper, no-op in `__DEV__`, batched flush.

**Events to instrument** (mapped to brief's verification targets):

- `onboarding_completed` — funnel step
- `paywall_shown`, `paywall_converted` — paywall conversion (target: 5%)
- `milestone_reached`, `milestone_shared` — share rate (target: 15%)
- `app_opened`, `scan_completed` — D7 retention (target: 40%)
- `relapse_logged` — retention through setbacks
- `coach_message_sent` (Phase 2) — AI engagement

PostHog cohorts answer the brief's verification §10 directly.

### Code review checkpoint

Before App Store submission:

- One full pass on all P0 user copy through the brand voice ("curious-tech, not clinical-pity"). Avoid the words: "journey", "fight", "battle", "win". Prefer: "heal", "recover", "see", "rebuild".
- One privacy review — `PRIVACY_POLICY.md` already exists; update for HealthKit + AI coach data flows before those phases ship.

---

## Suggested order of execution (week-by-week)

| Week  | Tasks                                                                         |
| ----- | ----------------------------------------------------------------------------- |
| 1     | Task 1.1 share card; Cross-cutting analytics setup                            |
| 2     | App Store submission prep                                                     |
| 3–4   | Task 2.1 HealthKit                                                            |
| 5–6   | Task 2.2 widget                                                               |
| 7–9   | Task 2.3 AI coach (largest single task)                                       |
| 10    | Task 2.4 onboarding v2; review verification metrics; decide on Phase 3        |
| Async | Phase 0 naming decision (ClickUp); Phase 0 asset pass before App Store submit |

Tasks 1.2 (citations), 1.3 (relapse wiring + Bio-Twin desaturation), and 1.4 (insights card) were completed in the prior session — see the `feat/positioning-p0` branch.

---

## Delegation guidance (for the deepseek-worker subagent)

Tasks well-suited for delegation (clear contract, ~150+ LOC, no irreversible operations):

- Task 1.1 (share card) — pure UI + capture, isolated
- Task 1.2 (citations) — data + simple modal component
- Task 2.1 (HealthKit, on-device portion only) — module-shaped
- Task 2.4 (onboarding screens) — repetitive UI from a clear spec

Tasks NOT to delegate (require judgment, taste, or have irreversible coupling):

- Phase 0 naming — taste decision
- Task 1.3 (relapse wiring) — emotional UX, cross-screen choreography
- Task 2.2 (native widget) — irreversible Xcode target setup
- Task 2.3 (AI coach) — security-sensitive (API keys), prompt design needs taste

---

## Single sentence to act on first

**Ship Task 1.1 (shareable milestone card) next** — every active user becomes a marketing channel. Naming is deferred to ClickUp and explicitly does NOT block this; the share card uses a single `BRAND_WORDMARK` constant that flips in one edit when the call is made.
