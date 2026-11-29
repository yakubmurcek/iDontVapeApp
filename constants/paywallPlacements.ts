/**
 * Paywall placement keys, matched verbatim against the Superwall dashboard.
 * Centralized so a typo is a compile error instead of a placement Superwall
 * silently ignores.
 *
 * The remake has one placement. The secondary ones the original app fired
 * (campaign_trigger, streak_saved, resist_milestone, insights_unlock,
 * relapse_cycle) are gone: nobody is asked to pay in the middle of a craving
 * or right after a slip.
 */
export const PAYWALL_PLACEMENTS = {
  /**
   * The hard gate. Registered for non-subscribers once the 72 hour free
   * window is over (see hooks/usePaywallGate.ts). Gated in the dashboard: its
   * `feature` closure unlocks only behind a real entitlement. No trial.
   */
  onboarding: 'onboarding',
} as const

export type PaywallPlacement = (typeof PAYWALL_PLACEMENTS)[keyof typeof PAYWALL_PLACEMENTS]
