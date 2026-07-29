import { create } from 'zustand'

/**
 * Transient hand-off flag from the onboarding flow to the main screen.
 *
 * This store is **deliberately NOT persisted**. It lives only in memory for the
 * lifetime of the current JS session, so it resets to `false` on every cold app
 * start. It can only be `true` in the same session that just finished onboarding
 * (calibration set it immediately before navigating to `/(main)`).
 *
 * IMPORTANT — this flag does NOT gate the hard paywall. The gate in
 * `app/(main)/_layout.tsx` locks and registers the Gated `onboarding` placement
 * on EVERY launch (gating on resolved entitlement, not on this flag), so a
 * non-subscriber who force-quits at the wall and reopens still hits it. The
 * flag's only job is cosmetic: it controls whether the locked screen waits ~1s
 * before the wall slides up (the "see it, can't touch it" reveal flourish,
 * shown once right after onboarding) or shows it immediately (every later
 * re-entry). See `hooks/usePaywallGate.ts`.
 *
 * Flow:
 *   1. `app/onboarding/calibration.tsx` calls `markJustCompletedOnboarding()`
 *      right before `router.replace('/(main)')`.
 *   2. The gate reads + `consume()`s it once, when entitlement resolves. If it
 *      was set, the wall reveal is delayed ~1s; otherwise it fires immediately.
 *      `consume()` flips it back to `false` so the flourish only plays once.
 */
interface OnboardingHandoffState {
  /** True only between finishing onboarding and the main screen consuming it. */
  justCompletedOnboarding: boolean
  /** Set by calibration just before navigating into the app. */
  markJustCompletedOnboarding: () => void
  /** Read-and-clear: returns the flag's value and resets it to false. */
  consume: () => boolean
}

export const useOnboardingHandoffStore = create<OnboardingHandoffState>((set, get) => ({
  justCompletedOnboarding: false,
  markJustCompletedOnboarding: () => set({ justCompletedOnboarding: true }),
  consume: () => {
    const wasSet = get().justCompletedOnboarding
    if (wasSet) set({ justCompletedOnboarding: false })
    return wasSet
  },
}))
