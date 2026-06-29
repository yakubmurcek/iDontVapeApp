# Onboarding Hard Paywall — Design

**Date:** 2026-06-29
**Branch:** `feat/onboarding-hard-paywall`
**Status:** Approved design → ready for implementation plan

## Problem

The Superwall paywall has a dead X (close) button in the top-left corner — it
renders but has no click behavior. We are replacing the loose model with a single
clear gate: a **true hard paywall** at the end of onboarding. The user must start
a **free trial** (subscribe) to enter the app. No close button, no skip, no
limited free version. There are no existing users, so there is nothing to migrate
or preserve.

## Decision summary

| Decision                | Choice                                                                   |
| ----------------------- | ------------------------------------------------------------------------ |
| Close (X) button        | **Removed entirely**                                                     |
| Skip / "limited" path   | **None** — subscribe is the only way into the app                        |
| Where the paywall fires | After the calibration damage reveal, before entering `/(main)`           |
| Free trial              | **Yes** — the trial is the offer                                         |
| Gating mechanism        | Superwall **Gated** paywall + a `feature` closure that enters the app    |
| Paywall design          | **Reuse the existing** paywall (the one with the dead X)                 |
| Editor work             | Driven by Claude via superwall-editor tools (user provides pairing code) |

## Fire point

`components/Onboarding/CalibrationAnim.tsx` runs a fixed timeline and calls
`onComplete()` at 7.5s, just after revealing "INITIAL DAMAGE INDEX — X%" at 6.5s.
`app/onboarding/calibration.tsx`'s `handleComplete` currently saves data and
immediately `router.replace('/(main)')`.

The paywall presents at this `onComplete` moment — peak intent (the user has just
seen their personalized damage score) — and entry to `/(main)` becomes gated
behind subscribing.

## How the hard gate works

Superwall's `usePlacement` `feature` closure runs **only when the user is allowed
through**. With the paywall configured as **Gated** in the dashboard, that means:

- Already subscribed / holdout / no paywall configured → `feature` runs → enters app.
- Paywall shown, user starts the trial / subscribes → `feature` runs → enters app.
- Paywall shown, user does **not** subscribe → `feature` does **not** run → they
  stay on the paywall. With the X removed and swipe-dismiss disabled, subscribing
  is the only exit. This is the hard gate.
- Registration error → `feature` does not run, so we add an `onError` fallback
  that enters the app (fail-open: an SDK failure must never permanently trap a
  user at the calibration screen).

## The two halves of the work

### A. Superwall editor (dashboard — the actual X removal)

Driven by Claude through the superwall-editor tools after the user opens the
paywall editor and shares the pairing code.

1. **Delete** the X / close-button node.
2. **Set the paywall's feature-gating behavior to Gated.**
3. **Disable** swipe-down / interactive dismissal so subscribing is the only exit.
4. **Configure** the free-trial product, and ensure a visible **Restore Purchases**
   control plus **Terms** and **Privacy** links (App Store Guideline 3.1.1 — a
   hard paywall is allowed, but Restore + subscription terms are required).
5. **Campaign / audience rule** matching the new `onboarding` placement — always
   present so every new user hits the gate once.

### B. App code (implemented directly)

1. **`constants/paywallPlacements.ts`** — add a placement:

   ```ts
   /** Fires once after onboarding calibration — the hard gate into the app. */
   onboarding: 'onboarding',
   ```

   (Must match the placement string configured in the Superwall dashboard.)

2. **`app/onboarding/calibration.tsx`** — gate entry behind the paywall:
   - Use `useTrackedPlacement` (the funnel-instrumented wrapper) with an
     `onError: () => router.replace('/(main)')` fail-open fallback.
   - In `handleComplete`: save data as today (`completeOnboarding`, `addLog`,
     `resetOnboarding`), then register the placement with a gated feature:

     ```ts
     registerPlacement({
       placement: PAYWALL_PLACEMENTS.onboarding,
       trigger: 'onboarding_complete',
       feature: () => router.replace('/(main)'),
     })
     ```

   - Entry to `/(main)` now happens **only** via that `feature` closure (entitled)
     or the `onError` fallback. The unconditional `router.replace('/(main)')` is
     removed.

## What stays the same

- The existing analytics funnel: the new fire reuses `useTrackedPlacement`, so it
  emits `paywall_triggered → paywall_shown → paywall_converted /
purchase_restored / paywall_dismissed / paywall_skipped` with
  `trigger: 'onboarding_complete'`.
- `SubscriptionTracker.tsx` continues mirroring subscription status to PostHog.
- The 5 existing mid-session soft placements are left in place untouched. Since
  every user past onboarding is now a subscriber, they are effectively redundant
  but harmless (they skip for paying users). Removing them is out of scope.

## Edge cases

- **Superwall SDK error / no config:** `onError` (and Superwall's own fail-open on
  a missing placement config) lands the user in `/(main)`. A misconfigured
  dashboard fails open to free access rather than trapping users — dashboard
  config is the source of truth for the gate.
- **Reduce Motion:** `CalibrationAnim` already honors it; `onComplete` timing is
  unchanged, so the paywall fires identically.

## Acceptance criteria

- Completing onboarding presents the paywall over the calibration-complete screen.
- The paywall has **no X** and **no skip**; the only paths are start-trial/subscribe
  and Restore.
- Starting the trial / subscribing (or restoring) → enters `/(main)`.
- Declining (not subscribing) → user remains on the paywall; they cannot reach
  `/(main)`.
- A forced registration error still lands the user in `/(main)` (fail-open).
- The funnel events fire with `trigger: 'onboarding_complete'`.

## Out of scope

- Building a brand-new paywall design (we reuse the existing one).
- Removing or rewriting the mid-session soft placements.
- Pricing / product-ID changes beyond enabling the trial offer.
- Migrating analytics into a unified PostHog webhook (tracked separately).
