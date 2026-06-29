# Onboarding Hard Paywall — Design

**Date:** 2026-06-29
**Branch:** `feat/onboarding-hard-paywall`
**Status:** Approved design → ready for implementation plan

## Problem

The Superwall paywall has a dead X (close) button in the top-left corner — it
renders but has no click behavior, so it can't be tapped or do anything. Beyond
the broken button, the monetization model is being changed: instead of relying
only on dismissible mid-session soft paywalls, the app will present a **hard
paywall during onboarding**, at the highest-intent moment, to minimize uninstalls
and maximize subscribe rate.

## Decision summary

| Decision                 | Choice                                                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Close (X) button         | **Removed entirely** from the paywall design                                                                                                                        |
| Where the paywall fires  | After the calibration damage reveal, before entering `/(main)`                                                                                                      |
| No-pay path              | **Hard-look, soft-floor** — no X, but a subtle "Continue with limited version" link, **visible immediately** (not delayed). Skippers land in the existing free app. |
| Free trial               | **Yes** (e.g. 7-day → auto-converts)                                                                                                                                |
| Existing soft placements | **Kept unchanged** as the re-engagement upsell net for skippers                                                                                                     |
| Paywall design           | **Reuse the existing** paywall (the one with the dead X), adapted for the onboarding placement                                                                      |
| Editor work              | Driven by Claude via superwall-editor tools (user provides pairing code)                                                                                            |

## Why hard-look soft-floor (not a true hard gate)

- The app is built free-first: there is **no subscription gate today**.
  `subscriptionStatus` (from `expo-superwall`'s `useUser`) is read only by
  `components/SubscriptionTracker.tsx` for analytics. Premium features (streak
  freeze, premium insights) gate by _firing a soft paywall when tapped_, not by
  hiding behind an entitlement check.
- Therefore the "limited version" skippers fall into **already exists** — it is
  the current free experience. No new gating code is required.
- A visible skip link keeps the flow compliant with App Store Guideline 3.1.1
  (a clear way to use the app without paying). "Hard" here is purely visual
  emphasis: no corner X, prominent trial CTA, de-emphasized skip.

## Fire point

`components/Onboarding/CalibrationAnim.tsx` runs a fixed timeline and calls
`onComplete()` at 7.5s, just after revealing "INITIAL DAMAGE INDEX — X%" at 6.5s.
`app/onboarding/calibration.tsx`'s `handleComplete` currently saves data and
immediately `router.replace('/(main)')`.

The paywall presents at this `onComplete` moment — peak emotional intent
(user has just seen their personalized damage score).

## The two halves of the work

### A. Superwall editor (dashboard — the actual X removal)

Driven by Claude through the superwall-editor tools after the user opens the
paywall editor and shares the pairing code.

1. **Delete** the X / close-button node from the paywall design.
2. **Add** a low-key "Continue with limited version" text link — small, muted,
   placed at the bottom, visible immediately. Click behavior = **close paywall**
   (produces a `declined` dismiss result).
3. **Disable** swipe-down / interactive dismissal so the only exits are
   _subscribe_ or _that link_.
4. **Configure** the free-trial product and ensure a visible **Restore Purchases**
   control plus **Terms** and **Privacy** links (Apple Guideline 3.1.1).
5. **Campaign / audience rule** matching the new `onboarding` placement —
   always present (no holdout) so every new user sees it once.

### B. App code (implemented directly)

1. **`constants/paywallPlacements.ts`** — add a placement:

   ```ts
   /** Fires once after onboarding calibration — the primary conversion moment. */
   onboarding: 'onboarding',
   ```

   (Must match the placement string configured in the Superwall dashboard.)

2. **`app/onboarding/calibration.tsx`** — replace the unconditional navigation
   with a paywall presentation that never traps the user:
   - Use `useTrackedPlacement` (already the funnel-instrumented wrapper).
   - In `handleComplete`: save data as today (`completeOnboarding`, `addLog`,
     `resetOnboarding`), then
     `registerPlacement({ placement: PAYWALL_PLACEMENTS.onboarding, trigger: 'onboarding_complete' })`.
   - Navigate to `/(main)` in **`onDismiss`**, **`onSkip`**, and **`onError`** so
     that purchase, restore, skip-link, no-audience-match, _and_ any SDK failure
     all proceed into the app. The user can never get stuck on the calibration
     screen.

3. **No throttle** on the `onboarding` placement. The mid-session soft placements
   keep their existing `recordPaywallShown` / `canShowPaywallToday` daily cap at
   their call sites; onboarding is a one-time fire and must not be suppressed.

## What stays the same

- The 5 existing soft placements (`campaign_trigger`, `streak_saved`,
  `resist_milestone`, `insights_unlock`, `relapse_cycle`) — unchanged.
- All existing analytics. The new fire reuses the `useTrackedPlacement` funnel,
  so it automatically emits `paywall_triggered → paywall_shown →
paywall_converted / purchase_restored / paywall_dismissed / paywall_skipped`
  with `trigger: 'onboarding_complete'`.
- `SubscriptionTracker.tsx` continues mirroring subscription status to PostHog.

## Edge cases

- **Superwall SDK error / no config:** `onError` navigates to `/(main)` — failure
  never blocks app entry.
- **Already-subscribed user re-running onboarding:** `onSkip` (no audience match
  / holdout) navigates to `/(main)`.
- **Existing installs (already onboarded):** never see the onboarding paywall;
  the soft placements continue to serve them. Acceptable for a pre-release app.
- **Reduce Motion:** `CalibrationAnim` already honors it; the `onComplete` timing
  is unchanged, so the paywall fires identically.

## Acceptance criteria

- Completing onboarding presents the paywall over the calibration-complete screen.
- The paywall has **no X**; the only exits are subscribe and the visible
  "Continue with limited version" link.
- Tapping subscribe (or completing the trial) → enters `/(main)` with premium
  entitlement.
- Tapping the skip link → enters `/(main)` in the free (limited) experience.
- A forced SDK error still lands the user in `/(main)`.
- The funnel events fire with `trigger: 'onboarding_complete'`.

## Out of scope

- Building a brand-new paywall design (we reuse the existing one).
- Adding hard entitlement gates inside `/(main)` (the free tier + soft placements
  remain the model for non-subscribers).
- Pricing / product-ID changes beyond enabling the trial offer.
- Migrating analytics into a unified PostHog webhook (tracked separately).
