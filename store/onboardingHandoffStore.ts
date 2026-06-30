import { create } from 'zustand'

/**
 * Transient hand-off flag from the onboarding flow to the main screen.
 *
 * This store is **deliberately NOT persisted**. It lives only in memory for the
 * lifetime of the current JS session, so it resets to `false` on every cold app
 * start. That property is what makes the post-onboarding paywall fire exactly
 * once: it can only be `true` in the same session that just finished onboarding
 * (calibration set it immediately before navigating to `/(main)`), and a
 * subscribed/returning user who merely reopens the app starts a fresh session
 * with the flag back at `false` — so they never see the gate again.
 *
 * Flow:
 *   1. `app/onboarding/calibration.tsx` calls `markJustCompletedOnboarding()`
 *      right before `router.replace('/(main)')`.
 *   2. The main screen reads + `consume()`s it once on mount. If it was set, the
 *      screen renders locked and slides the onboarding paywall up over it ~1s
 *      later. `consume()` flips it back to `false` so a remount can't re-fire.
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
