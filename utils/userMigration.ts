/**
 * Migration of the persisted `user-profile` store from the original app (v0:
 * damage score, puffs, nicotine strength, cost per puff) to the remake (v1:
 * the user's own weekly spend and currency, an explicit current run).
 *
 * Pure so it can be tested against a fixture of the real v0 shape.
 */

export interface MoneyGoal {
  label: string
  amount: number
}

export interface UserProfileV1 {
  hasCompletedOnboarding: boolean
  /** First quit, never moved by a slip. ISO. */
  quitDate: string | null
  /** When the app was set up; starts the free window. ISO. */
  onboardedAt: string | null
  /**
   * The latest onboarding: day 1 of the daily steps. Unlike `onboardedAt` it
   * starts over after "Reset all data" or a reinstall. ISO.
   */
  programStartedAt: string | null
  weeklySpend: number
  currency: string
  motivation: string
  triggers: string[]
  riskWindow: { start: number; end: number; label: string } | null
  moneyGoal: MoneyGoal | null
  celebratedStageIds: string[]
}

interface UserProfileV0 {
  hasCompletedOnboarding?: boolean
  quitDate?: string | null
  lastVapeDate?: string | null
  puffsPerDay?: number
  costPerPuff?: number
  motivation?: string
  triggers?: string[]
  riskWindow?: UserProfileV1['riskWindow']
  quitFundGoal?: { label: string; amountCents: number } | null
}

/** The old app assumed USD at $0.02 a puff; keep that as the migrated spend. */
export function migrateUserProfileV0(raw: unknown): UserProfileV1 {
  const v0 = (raw && typeof raw === 'object' ? raw : {}) as UserProfileV0
  const puffs = Number.isFinite(v0.puffsPerDay) ? (v0.puffsPerDay as number) : 100
  const costPerPuff = Number.isFinite(v0.costPerPuff) ? (v0.costPerPuff as number) : 0.02
  const weeklySpend = Math.round(puffs * costPerPuff * 7 * 100) / 100

  return {
    hasCompletedOnboarding: Boolean(v0.hasCompletedOnboarding),
    quitDate: v0.quitDate ?? null,
    // v0 never stored when onboarding finished. The quit date was set at that
    // moment, so it is the closest truth: an install from the last 72 hours
    // gets the rest of its free window, an older one goes straight to the wall.
    onboardedAt: v0.quitDate ?? null,
    programStartedAt: v0.quitDate ?? null,
    weeklySpend,
    currency: 'USD',
    motivation: typeof v0.motivation === 'string' ? v0.motivation.trim() : '',
    triggers: Array.isArray(v0.triggers) ? v0.triggers : [],
    riskWindow: v0.riskWindow ?? null,
    moneyGoal: v0.quitFundGoal
      ? { label: v0.quitFundGoal.label, amount: v0.quitFundGoal.amountCents / 100 }
      : null,
    celebratedStageIds: [],
  }
}
