# Onboarding Hard Paywall — Design

**Date:** 2026-06-29 (revised 2026-06-30)
**Branch:** `feat/onboarding-hard-paywall`
**Status:** Approved design → ready for implementation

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

## How the hard gate works

Superwall's `usePlacement` `feature` closure runs **only when the user is allowed
through**. With the paywall configured as **Gated** in the dashboard:

- Already subscribed / holdout / no paywall configured → `feature` runs → app
  unlocks immediately (no visible wall, or it dismisses at once).
- Paywall shown, user subscribes (monthly or yearly) → `feature` runs → unlocks.
- Paywall shown, user does **not** subscribe → `feature` does **not** run → the
  wall stays up over the locked screen. With the X removed and swipe-dismiss
  disabled, subscribing is the only exit. This is the hard gate.
- Registration error → `feature` does not run, so an `onError` fallback unlocks
  the app (fail-open: an SDK failure must never permanently trap a user behind a
  locked screen).

## The two halves of the work

### A. Superwall editor (dashboard)

Driven by Claude through the superwall-editor tools after the user opens the
paywall editor and shares the pairing code.

1. **Two-tier offer:** Monthly + Yearly selectors. Yearly is the visually
   dominant / pre-selected best-value tier (e.g. a "BEST VALUE" or savings badge),
   Monthly is the secondary option. **No trial copy** anywhere ("Start Free
   Trial", "7 DAYS FREE", "7 days free, then…" must all be gone).
2. **Delete** the X / close-button node (already done).
3. **Set the paywall's feature-gating behavior to Gated.**
4. **Disable** swipe-down / interactive dismissal so subscribing is the only exit.
5. **Configure** the two real products (monthly + yearly, no introductory offer)
   and ensure a visible **Restore Purchases** control plus **Terms** and
   **Privacy** links (App Store Guideline 3.1.1 — a hard paywall is allowed, but
   Restore + subscription terms are required).
6. **Campaign / audience rule** matching the `onboarding` placement — always
   present so every new user hits the gate once.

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

3. **Main screen (`app/(main)`)** — on mount in the post-onboarding case:
   - Render in a **locked** state (dimmed/blurred, interactions blocked).
   - After a short delay (~1s), register the `onboarding` placement via
     `useTrackedPlacement` with `onError` fail-open.
   - The `feature` closure (and `onError`) **unlocks** the screen (clears the
     locked state) rather than navigating.

   The exact lock-state mechanism (an overlay/context flag vs. an entitlement
   gate) is an implementation choice for the build step; the behavior above is the
   contract.

## What stays the same

- The analytics funnel: the fire reuses `useTrackedPlacement`, so it emits
  `paywall_triggered → paywall_shown → paywall_converted / purchase_restored /
paywall_dismissed / paywall_skipped` with `trigger: 'onboarding_complete'`.
- `SubscriptionTracker.tsx` continues mirroring subscription status to PostHog.
- The 5 existing mid-session soft placements are left in place untouched. Since
  every user past onboarding is now a subscriber, they are effectively redundant
  but harmless. Removing them is out of scope.

## Edge cases

- **Superwall SDK error / no config:** `onError` (and Superwall's own fail-open on
  a missing placement config) unlocks the main screen. A misconfigured dashboard
  fails open to access rather than trapping users behind a permanent lock.
- **Reduce Motion:** `CalibrationAnim` already honors it; `onComplete` timing is
  unchanged, so the navigate-then-wall sequence fires identically.

## Acceptance criteria

- Completing onboarding lands the user on the **locked** main screen, then the
  paywall slides up over it.
- The paywall offers **Monthly and Yearly**, **no trial copy**, with the yearly
  tier anchored as best value.
- The paywall has **no X** and **no skip**; the only paths are subscribe and
  Restore.
- Subscribing (or restoring) → the main screen **unlocks** and is fully usable.
- Declining → the wall stays over the locked screen; the app cannot be used.
- A forced registration error still unlocks the screen (fail-open).
- The funnel events fire with `trigger: 'onboarding_complete'`.

## Out of scope

- Building a brand-new paywall design (we reuse the existing one).
- Removing or rewriting the mid-session soft placements.
- Migrating analytics into a unified PostHog webhook (tracked separately).
