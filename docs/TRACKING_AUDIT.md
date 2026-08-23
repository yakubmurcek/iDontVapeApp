# Tracking & Monetization Reference

**Last updated:** 2026-06-28
**Status:** Living reference for the analytics + monetization instrumentation (PostHog, Sentry, Superwall). Originated as a pre-launch audit (2026-06-26); the three dead events it flagged are now wired (PR #35).

---

## Overview

Foundation is solid and consent-gated: PostHog, Sentry, and Superwall are correctly wired. The full paywall → trial → purchase funnel now emits events from the SDK's native signals. The remaining known limitation is the lack of a **server-side subscription lifecycle** — cancellations/renewals are only observed when the app next opens.

| Area                       | Status                          |
| -------------------------- | ------------------------------- |
| PostHog foundation         | WIRED                           |
| Sentry foundation          | WIRED                           |
| Superwall placements (5/5) | WIRED                           |
| Paywall → analytics        | WIRED                           |
| Trial / purchase funnel    | WIRED (client-side)             |
| Subscription lifecycle     | PARTIAL (no server-side signal) |

---

## Funnel stage status

| #   | Stage                         | Wired?              | Evidence                                                                    | Notes                                                                                                                                                                                             |
| --- | ----------------------------- | ------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a   | App install / first open      | WIRED               | `utils/analyticsBootstrap.ts` (`trackInstallOnce`), `app/_layout.tsx:54,63` | `app_installed` fires once per install on first _consented_ session, latched via persisted `installTracked`. Not sourced from Superwall's `appInstall` (fires pre-consent → dropped by the gate). |
| b   | Onboarding completion         | WIRED               | `app/onboarding/index.tsx:18`, `store/userStore.ts:164`                     | Start→finish pair gives clean conversion. Per-step drop-off via `screenViewed`.                                                                                                                   |
| c   | Paywall view (each placement) | WIRED               | `hooks/useTrackedPlacement.ts:72,109`                                       | `paywall_triggered` (intent) + `paywall_shown` (actual present) per placement. All 5 placements fire.                                                                                             |
| d   | Trial start                   | WIRED               | `utils/superwallAnalytics.ts`, native `freeTrialStart`                      | `trial_started` now distinct from direct purchase.                                                                                                                                                |
| e   | Trial → paid conversion       | WIRED (client-side) | `hooks/useTrackedPlacement.ts:82`, `components/SubscriptionTracker.tsx:45`  | `paywall_converted` on purchase + `subscription_status_changed` on free→premium. No server-side webhook yet.                                                                                      |
| f   | Cancellation / churn          | PARTIAL             | `SubscriptionTracker.tsx:45`                                                | Premium→free only observed on app open when Superwall resolves status. No server-side cancellation event.                                                                                         |
| g   | Retention (DAU / daily scan)  | WIRED               | `app/_layout.tsx:54,63`, `app/(main)/scan.tsx:143`                          | Strong: app opens, scans, breathing, cravings, notifications all tracked.                                                                                                                         |
| h   | Share event (Bio-Twin card)   | WIRED               | `components/Celebration/MilestoneCelebration.tsx:142`                       | `milestone_shared` on share-card capture+share. `share_progress_tapped` covers text-only share.                                                                                                   |

---

## Purchase-funnel event sourcing

The paywall _presentation_ lifecycle (`useTrackedPlacement`) cannot see trial vs direct purchase (a `purchased` `PaywallResult` carries no trial flag) or StoreKit failures (`onError` is a presentation/SDK error, not a purchase error). So these are sourced from the SDK's **native events** via the headless `SuperwallEventTracker` + pure `mapSuperwallEvent()`:

| Catalog event                             | Source                                     | Owner                   |
| ----------------------------------------- | ------------------------------------------ | ----------------------- |
| `trial_started`                           | native `freeTrialStart`                    | `SuperwallEventTracker` |
| `purchase_failed`                         | native `transactionFail` (carries `error`) | `SuperwallEventTracker` |
| `purchase_abandoned`                      | native `transactionAbandon`                | `SuperwallEventTracker` |
| `app_installed`                           | first consented session (latched)          | `analyticsBootstrap`    |
| `paywall_converted` / `purchase_restored` | `onDismiss` result                         | `useTrackedPlacement`   |
| `subscription_status_changed`             | `useUser()` status transition              | `SubscriptionTracker`   |

Each event has exactly one owner — `mapSuperwallEvent()` returns `null` for events owned elsewhere to avoid double-counting.

---

## Known limitations / future work

1. **No server-side subscription lifecycle.** Superwall is the sole monetization layer (no RevenueCat). No cancellation webhooks, no renewal events. Subscription state only refreshes when the app opens — a user who cancels via App Store settings and never reopens won't appear as churned. Acceptable for launch; blocks accurate LTV/churn measurement later. (RevenueCat webhooks or Superwall server events is the post-launch upgrade.)

2. **No `useSubscription` hook/store.** Entitlement state is read directly from `expo-superwall`'s `useUser()` at the single consumer (`SubscriptionTracker`). Thin abstraction — fine until a second screen needs premium state.

3. **Preview builds upload Sentry source maps** (`eas.json` `preview` profile). Requires `SENTRY_AUTH_TOKEN` at build time. Fine if intentional; fails the build if the token is missing.

4. **`paywall_skipped` includes holdout users** — users in a Superwall audience holdout fire `paywall_skipped`, not `paywall_shown`. Treat skip-as-non-conversion, not skip-as-error, in dashboards.

---

## What's wired (reference)

- **PostHog init** (`utils/analytics.ts:106-128`): lazy, consent-gated, no autocapture, no PII. Event catalog at lines 32-85 (typo-proof constants).
- **Sentry init** (`utils/crashReporting.ts`): deferred until consent resolves. `utils/analyticsBootstrap.apply` calls `initSentry()` only once consent comes back granted, so nothing initializes (and no native crash handler installs) for a user who never opts in; afterwards `beforeSend` keeps gating JS events on the same consent switch. Cost of deferral: Sentry's App Start span is permanently lost (see the header note in `utils/crashReporting.ts`). Source-map upload gated: dev builds disable (`eas.json:14`), production uploads via `SENTRY_AUTH_TOKEN`.
- **Superwall init** (`app/_layout.tsx:183`): `SuperwallProvider` with iOS+Android keys from env. Key missing → dev warning.
- **SubscriptionTracker** (`components/SubscriptionTracker.tsx`): renders at `app/_layout.tsx:200`, inside `<SuperwallProvider>`. Registers `plan` super-property, fires `subscription_status_changed` on real transitions.
- **SuperwallEventTracker** (`components/SuperwallEventTracker.tsx`): renders at `app/_layout.tsx:201`. Mirrors native purchase-funnel events into PostHog via `mapSuperwallEvent()`.
- **All 5 Superwall placements** fire at their intended trigger points (see map below).
- **Keys are env-gated**: `EXPO_PUBLIC_SUPERWALL_IOS_KEY`, `EXPO_PUBLIC_SUPERWALL_ANDROID_KEY`, `EXPO_PUBLIC_POSTHOG_API_KEY`, `EXPO_PUBLIC_POSTHOG_HOST` all via `process.env` with `.env.example` documentation.

---

## Superwall placement map

| Key                | Constant        | Triggered at                               | Trigger label                                 |
| ------------------ | --------------- | ------------------------------------------ | --------------------------------------------- |
| `campaign_trigger` | campaignTrigger | `app/(main)/index.tsx:139`                 | `dashboard_day3` (day-3 auto-fire, 3s delay)  |
| `campaign_trigger` | campaignTrigger | `app/(main)/index.tsx:197`                 | `milestone_dismiss` (after celebration queue) |
| `campaign_trigger` | campaignTrigger | `app/(main)/organ/[id].tsx:76`             | `organ_detail_back` (back-button moment)      |
| `streak_saved`     | streakSaved     | `app/(main)/scan.tsx:168`                  | `streak_freeze_consumed`                      |
| `resist_milestone` | resistMilestone | `app/(main)/sos.tsx:252`                   | `third_resist` (3rd craving resisted)         |
| `insights_unlock`  | insightsUnlock  | `components/Dashboard/InsightsCard.tsx:53` | `insights_lock_tap` (user-initiated)          |
| `relapse_cycle`    | relapseCycle    | `app/(main)/relapse.tsx:88`                | `second_relapse` (2nd+ relapse only)          |

---

## Funnel diagram (what you can measure today)

```
[Reel impression] → saves/shares (TikTok analytics)
        ↓
[Profile/link clicks] → App Store views (TikTok + App Store Connect)
        ↓
[App Store view → install] → ASO conversion rate (App Store Connect)
        ↓
[app_installed] ✅ first consented session (PostHog)
        ↓
[app_opened] ✅ → DAU proxy (PostHog)
        ↓
[onboarding_started → onboarding_completed] ✅ (PostHog)
        ↓
[paywall_triggered → paywall_shown] ✅ per placement (PostHog)
        ↓
[trial_started] ✅ native freeTrialStart (PostHog)
        ↓
[paywall_converted] ✅ purchase (PostHog)
   ├─ [purchase_failed] ✅ native transactionFail
   └─ [purchase_abandoned] ✅ native transactionAbandon
        ↓
[subscription_status_changed] ✅ on app open (PostHog)
        ↓
[cancellation] ⚠️ no server-side signal — client-only, on app open
        ↓
[retention: scan_completed, craving_resisted, breathing_*] ✅ (PostHog)
```

The remaining gap is **server-side** cancellation/renewal visibility — a post-launch upgrade (RevenueCat or Superwall server events), not a blocker.
