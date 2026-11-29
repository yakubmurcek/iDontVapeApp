import { describe, expect, it } from 'vitest'

import { migrateUserProfileV0 } from '../utils/userMigration'

// Shape persisted by build 11 (store/userStore.ts before the remake).
const v0 = {
  vapingDurationMonths: 24,
  nicotineStrength: 20,
  puffsPerDay: 150,
  quitDate: '2026-11-29T14:06:00.000Z',
  lastVapeDate: null,
  initialDamageScore: 0.42,
  hasCompletedOnboarding: true,
  costPerPuff: 0.02,
  celebratedMilestoneIds: ['heartRateDrops'],
  quitFundGoal: { label: 'New shoes', amountCents: 12000 },
  lastRelapseContext: null,
  shareCount: 1,
  triggers: ['stress'],
  motivation: 'I want to breathe without chest pain',
  riskWindow: { start: 18, end: 22, label: 'Evening' },
}

describe('migrateUserProfileV0', () => {
  it('keeps what the user entered and converts spend and goal', () => {
    const v1 = migrateUserProfileV0(v0)
    expect(v1.hasCompletedOnboarding).toBe(true)
    expect(v1.quitDate).toBe(v0.quitDate)
    expect(v1.onboardedAt).toBe(v0.quitDate)
    expect(v1.weeklySpend).toBe(21) // 150 puffs x $0.02 x 7
    expect(v1.currency).toBe('USD')
    expect(v1.motivation).toBe(v0.motivation)
    expect(v1.triggers).toEqual(['stress'])
    expect(v1.riskWindow).toEqual(v0.riskWindow)
    expect(v1.moneyGoal).toEqual({ label: 'New shoes', amount: 120 })
    expect(v1.celebratedStageIds).toEqual([])
  })

  it('survives an empty or broken store', () => {
    const v1 = migrateUserProfileV0(undefined)
    expect(v1.hasCompletedOnboarding).toBe(false)
    expect(v1.quitDate).toBeNull()
    expect(v1.weeklySpend).toBe(14)
    expect(v1.moneyGoal).toBeNull()
  })
})
