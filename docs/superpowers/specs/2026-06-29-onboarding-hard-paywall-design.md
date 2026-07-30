# Onboarding Hard Paywall — Design

**Date:** 2026-06-29 (revised 2026-06-30; status verified 2026-07-30)
**Branch:** `feat/onboarding-hard-paywall` → merged to `dev` as `031eb8f` (PR #37)
**Status:** ✅ **Shipped — both halves.** App code merged; Superwall dashboard
config verified live (see section A). Remaining: on-device verification, which
needs a fresh native build because `expo-blur` was added.

## Problem

The Superwall paywall had a dead X (close) button and a loose, optional model. We
replace it with a single clear gate: a **true hard paywall** right after
onboarding. There is no close button, no skip, and no limited free version — the
only way into the working app is to subscribe. There are no existing users, so
there is nothing to migrate or preserve.

Two refinements over the first cut of this design:

1. **No free trial.** Pricing is a straight **Monthly + Yearly** choice (yearly is
   the anchored best-value option). This matches the category — most vape/quit
   apps run a no-trial hard wall — and removes the App-Store intro-offer approval
   dependency and trial-abuse/refund risk.
2. **Locked-screen-then-wall reveal.** Instead of firing the wall on the
   calibration screen, we let the user's **main screen render underneath in a
   locked state** so they feel "this is mine," then slide the paywall up over it
   ~1s later. They get the ownership pull without getting free use of the app. It
   is still a true hard wall — the screen behind is bait, not access.

## Decision summary

| Decision                | Choice                                                                              |
| ----------------------- | ----------------------------------------------------------------------------------- |
| Close (X) button        | **Removed entirely**                                                                |
| Skip / "limited" path   | **None** — subscribe is the only way into the app                                   |
| Pricing tiers           | **Monthly + Yearly** (two tiers; yearly anchored as best value)                     |
| Free trial              | **No** — straight paid, no intro offer                                              |
| Where the paywall fires | Main screen renders **locked**; wall slides up ~1s after the user lands on it       |
| Gating mechanism        | Superwall **Gated** paywall + a locked main-screen state; `feature` closure unlocks |
| Paywall design          | **Reuse the existing** paywall (two-tier, no trial copy)                            |
| Editor work             | Driven by Claude via superwall-editor tools (user provides pairing code)            |

## Fire point & the locked-screen reveal

`components/Onboarding/CalibrationAnim.tsx` runs a fixed timeline and calls
`onComplete()` at 7.5s, just after revealing "INITIAL DAMAGE INDEX — X%" at 6.5s.

New sequence:

1. Calibration damage reveal finishes → `handleComplete` saves data
   (`completeOnboarding`, `addLog`, `resetOnboarding`).
2. The app navigates to `/(main)` **unconditionally** — the main screen (the
   Bio-Twin) mounts in a **locked** state: fully rendered but dimmed/blurred with
   interactions blocked. The user sees their result is real and theirs.
3. After a short beat (~1s on the main screen), the `onboarding` placement
   registers and the **paywall slides up over the locked main screen** — a
   deliberate, animated gate, not a random pop-up.
4. The `feature` closure runs only when the user is allowed through, and it
   **unlocks** the app (marks entitled / dismisses the lock overlay).

This is the "see it, can't touch it" moment at peak intent: the user has just seen
their personalized damage score and their own Bio-Twin, and the only way to
actually use it is to subscribe.

The lock overlay is a real **`expo-blur` `BlurView`** (dark tint + faint scrim),
not an opaque dim — the user can still make out their Bio-Twin through the blur
("this is mine") while every touch is absorbed.

## Gate on every launch (not once)

The gate must be evaluated on **every** app entry, not only the mount that
follows onboarding. An earlier cut gated on the transient
`onboardingHandoffStore` flag alone, which opened a bypass: a non-subscriber who
hit the wall, **force-quit the app, and reopened** started a fresh JS session
with the (non-persisted) flag back at `false`. The gate effect early-returned,
the screen rendered **unlocked**, and — since onboarding-complete is persisted —
they landed straight in the working app for free.

The fix is to gate on **entitlement at every launch**. On every `/(main)` mount
the group starts **locked** (`paywallGateStore` initialises to `isLocked: true`
and is never persisted, so there is no unlocked first frame and no on-disk flag
to tamper with), then reads Superwall's resolved `subscriptionStatus`:

- `ACTIVE` (incl. a cached/offline ACTIVE for a known subscriber) → unlock
  immediately, **without registering** the placement. Subscribers never see the
  wall and their reopens don't emit `paywall_triggered`/`paywall_skipped`, so the
  onboarding funnel stays clean.
- `INACTIVE` → register the Gated `onboarding` placement; the wall slides up and
  the `feature` closure unlocks only on a successful subscribe/restore.
- `UNKNOWN` → stay locked and wait; the gate resolves once Superwall settles the
  status.

The transient flag is demoted to **cosmetic only** — it controls the ~1s
locked-reveal delay on the first post-onboarding hit; every later re-entry shows
the wall immediately (delay `0`).

> **Fail-closed on SDK error (revises the original "fail-open" rule).** The
> non-subscriber path keeps the lock on a registration/SDK error rather than
> unlocking. This closes a residual bypass — a non-entitled user could otherwise
> force an error (e.g. launch in airplane mode so the paywall can't load) to slip
> past the wall. It traps no legitimate subscriber: real subscribers unlock from
> the cached `ACTIVE` entitlement, independent of the error path. A non-subscriber
> with no connectivity stays on the locked screen until they reopen with a
> network — which they need anyway to subscribe. (Note: Superwall's _own_
> fail-open when a placement has no dashboard config is a separate layer and is
> intentionally kept, so a misconfigured campaign doesn't brick the app.)

## How the hard gate works

Superwall's `usePlacement` `feature` closure runs **only when the user is allowed
through**. With the paywall configured as **Gated** in the dashboard:

- Already subscribed / holdout / no paywall configured → `feature` runs → app
  unlocks immediately (no visible wall, or it dismisses at once).
- Paywall shown, user subscribes (monthly or yearly) → `feature` runs → unlocks.
- Paywall shown, user does **not** subscribe → `feature` does **not** run → the
  wall stays up over the locked screen. With the X removed and swipe-dismiss
  disabled, subscribing is the only exit. This is the hard gate.
- Registration / SDK error → `feature` does not run and we **keep the lock**
  (fail-closed), so a forced error can't bypass the wall. A real subscriber is
  unaffected — they unlock from the cached `ACTIVE` entitlement, never via this
  path — and the gate recovers on the next launch. (See the fail-closed note
  above; Superwall's own no-config fail-open is a separate, intentionally-kept
  layer.)

## The two halves of the work

### A. Superwall editor (dashboard) — ✅ DONE

**Verified 2026-07-30 against the live Superwall API + the served paywall
document** (not against this doc's own to-do list, which had gone stale and was
still being quoted as outstanding weeks after the work landed).

Project `I Don't Vape` (16570) · iOS app 37000 (`pk_NcyeSppmLwP7ZvujgyFeH`,
matches `EXPO_PUBLIC_SUPERWALL_IOS_KEY`) · campaign **"Onboarding Hard Paywall"**
(68383) · paywall 178453.

1. ✅ **Two-tier offer, no trial.** Products on the paywall: `subscription_annual_1`
   as `primary`, `subscription_monthly_1` as `secondary`. `trial_period_days: 0`
   on the product; zero trial copy in the served document (the 132 `trial` hits
   are Superwall's own `state:products.*.trialPeriod*` template variables, not
   user-visible text).
2. ✅ **X / close-button removed.** Zero `close` / `Close` / `dismiss` occurrences
   in the served document.
3. ✅ **Feature gating = Gated.** API reports `"feature_gating": "gated"`.
4. ✅ **No dismissal path.** `presentation_style: "fullscreen"` with no close node.
5. ✅ **Products + legal.** Both products imported, linked to entitlement 38956,
   both `READY_TO_SUBMIT` in ASC. Served document contains **Restore** (×2),
   **Privacy** (×2) and **User Agreement** (×2 → Apple `stdeula`). Note the Terms
   link is labelled "User Agreement", so grepping for "Terms" finds nothing.
6. ✅ **Campaign / audience rule.** Placement `onboarding` (119121) is enabled on
   campaign 68383; audience 114845 is enabled with a **null expression** (matches
   every user) routing 100% to paywall 178453.

Also fixed since the original write-up: prices are now **dynamic**
(`products.primary.price` ×8, `products.secondary.price` ×4) with zero hardcoded
`7.99` / `49.99` / `SAVE 48%` literals, so non-US storefronts render their real
local price.

**Known cosmetic gaps (not blockers):** the paywall is still named "Example
Paywall" (`example-paywall-b9ee-2026-02-03`), and `subscription_monthly_1` is
attached twice — as both `secondary` and `tertiary`.

### B. App code

> **Note — revises the committed entry-gating.** Commit `8191db2` gated _entry_
> entirely (`feature: () => router.replace('/(main)')`, no unconditional
> navigation). The locked-screen-then-wall timing changes this: the main screen
> must render _first_, locked, and the placement fires from the main screen.

1. **`constants/paywallPlacements.ts`** — `onboarding: 'onboarding'` placement
   (already added). Update its doc comment to reflect "fires from the locked main
   screen," not "right after the calibration reveal."

2. **`app/onboarding/calibration.tsx`** — in `handleComplete`, save data as today,
   then navigate to `/(main)` **unconditionally** (drop the register-to-enter
   logic from this screen).

3. **Group layout (`app/(main)/_layout.tsx`)** — the gate lives here, NOT in
   `index.tsx`, so it covers **every** route in the group. `scan`, `logs`, `sos`,
   `relapse`, `settings` and `organ/[id]` are modal screens that render no lock
   of their own; a gate mounted only on the dashboard is bypassable by anything
   that deep-links past it (notification tap, widget, universal link). On
   **every** mount (gate-on-launch, not just the first post-onboarding one):
   - Start **locked** (`store/paywallGateStore.ts`, never persisted, initial
     `isLocked: true`) so there is no unlocked first frame.
   - Read `useUser().subscriptionStatus`. `ACTIVE` → unlock without registering.
     `INACTIVE` → register the `onboarding` placement via `useTrackedPlacement`.
     `UNKNOWN` → wait. The branching is `decideGateAction()` in
     `utils/paywallGate.ts` — pure and unit-tested.
   - **Fail closed** on a registration/SDK error: log, keep the lock.
   - **Route guard:** while locked, any route other than the dashboard is
     `replace`d back to it and the intended path is stashed as `pendingRoute`,
     then replayed once the gate unlocks — so a subscriber tapping a "Daily Scan
     Ready" push still lands on the scan screen, just after the entitlement
     check.
   - Delay the register by ~1s **only** on the first post-onboarding hit (the
     transient `onboardingHandoffStore` flag); otherwise fire immediately
     (delay `0`). The flag controls the reveal delay only — never whether the
     gate fires.
   - The `feature` closure **unlocks** rather than navigating.
   - **Stuck-gate recovery:** whenever we are locked with **no wall on screen**,
     arm a 15s timeout (`GATE_RESOLVE_TIMEOUT_MS`) that surfaces **Try Again**
     (re-queries Superwall via `useUser().refresh()`) and **Restore Purchases**
     (`useSuperwall().restorePurchases()`). It keys off the placement's
     `onPresent`/`onDismiss`, **not** off entitlement having resolved: "we
     decided to present" and "a wall is up" are different states, and a
     presentation that never lands (offline, Superwall down, misconfigured
     placement) must still reach recovery — fail-closed without an escape hatch
     locks out real subscribers whose receipt hasn't synced yet. A live paywall
     suppresses the timer; a dismissed one re-arms it.

4. **Dashboard (`app/(main)/index.tsx`)** — renders the locked state only: an
   `expo-blur` `BlurView` overlay (`experimentalBlurMethod="dimezisBlurView"` for
   Android) that absorbs touches, over the user's real Bio-Twin result.
   Accessibility props (`accessibilityElementsHidden` /
   `importantForAccessibility="no-hide-descendants"`) go on the **content
   wrapper**, never on the overlay — on the overlay they hide its own
   retry/restore controls while leaving the dashboard focusable, and an
   assistive-tech activation invokes `onPress` directly rather than dispatching a
   touch the overlay could absorb.

## What stays the same

- The analytics funnel: the fire reuses `useTrackedPlacement`, so it emits
  `paywall_triggered → paywall_shown → paywall_converted / purchase_restored /
paywall_dismissed / paywall_skipped` with `trigger: 'onboarding_complete'`.
- `SubscriptionTracker.tsx` continues mirroring subscription status to PostHog.
- The 5 existing mid-session soft placements are left in place untouched. Since
  every user past onboarding is now a subscriber, they are effectively redundant
  but harmless. Removing them is out of scope.

## Edge cases

- **Superwall SDK / registration error:** the gate stays **locked** (fail-closed)
  so a forced error can't bypass the wall; a real subscriber is unaffected (they
  unlock from the cached `ACTIVE` entitlement) and the gate recovers on the next
  launch. **No dashboard config for the placement** is a separate layer: Superwall
  itself runs the `feature` closure → unlock, so a misconfigured campaign doesn't
  brick the app rather than trapping users.
- **Reduce Motion:** `CalibrationAnim` already honors it; `onComplete` timing is
  unchanged, so the navigate-then-wall sequence fires identically.
- **Lapsed subscriber with scheduled notifications:** their local notifications
  survive the lapse on purpose — nothing cancels them on entitlement loss,
  because those pushes are the re-conversion path. Tapping one deep-links to a
  modal route, and the **route guard** is what bounces them to the wall. Without
  the guard this is a full bypass, since `notificationsEnabled` can only have
  been turned on while they were entitled.
- **Gate never produces a wall (offline fresh install, Superwall down, bad
  placement config):** a genuine subscriber would otherwise sit behind a spinner
  forever with no way in — whether the status stalled at `UNKNOWN` or resolved
  `INACTIVE` and the presentation failed. The 15s recovery UI covers both, since
  it keys off "is a wall on screen", and offers Try Again (a real re-query) plus
  Restore Purchases.
- **Screen reader on the locked screen:** only the overlay's own controls are
  exposed; the dashboard beneath is hidden from the a11y tree while locked.

## Acceptance criteria

- Completing onboarding lands the user on the **locked** main screen, then the
  paywall slides up over it.
- The paywall offers **Monthly and Yearly**, **no trial copy**, with the yearly
  tier anchored as best value.
- The paywall has **no X** and **no skip**; the only paths are subscribe and
  Restore.
- Subscribing (or restoring) → the main screen **unlocks** and is fully usable.
- Declining → the wall stays over the locked screen; the app cannot be used.
- A forced registration error keeps the screen **locked** (fail-closed); a real
  subscriber still unlocks from the cached `ACTIVE` entitlement.
- The funnel events fire with `trigger: 'onboarding_complete'`.
- **No force-quit bypass:** a non-subscriber who hits the wall, force-quits, and
  reopens lands back on the **locked** screen with the wall — never in the
  unlocked app. A subscriber reopening unlocks instantly without seeing the wall.
- **No deep-link bypass:** with entitlement `INACTIVE`, opening any `(main)`
  route directly (notification tap, widget, universal link) lands on the locked
  dashboard with the wall — never inside `scan` / `logs` / `settings`. Once
  unlocked, the originally requested route opens.
- **No screen-reader bypass:** with VoiceOver/TalkBack on, the locked dashboard
  exposes only the overlay's controls; the cards beneath are not reachable.
- **Not bricked when Superwall can't resolve:** after 15s on an unresolved
  status the user gets a working Try Again and Restore Purchases.

## Out of scope

- Building a brand-new paywall design (we reuse the existing one).
- Removing or rewriting the mid-session soft placements.
- Migrating analytics into a unified PostHog webhook (tracked separately).
