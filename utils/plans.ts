/**
 * If-then plans: one coping action per trigger ("When stress hits, I'll take
 * a walk"). The best-supported technique an app can deliver for staying
 * stopped: meta-analysis OR 1.70 for quitting smoking (McWilliams 2019,
 * docs/psychology.md). Made in onboarding, refreshed after a slip, shown in
 * "I'm craving" when that trigger is picked.
 *
 * Plans never leave the device and never go into a push: a trigger like
 * "I'm drinking" does not belong on a lock screen.
 */
import {
  type CravingTrigger,
  type Tactic,
  TACTIC_ACTION,
  isCravingTrigger,
  isTactic,
  triggerInfo,
} from '@/store/logsStore'

export type Plans = Partial<Record<CravingTrigger, Tactic>>

/** How many triggers get a plan in onboarding: the user's top ones. */
export const ONBOARDING_PLAN_LIMIT = 3

/**
 * The triggers that get a plan row in onboarding: the first picks, in the
 * order they were tapped. "Other" has no moment to plan for.
 */
export function onboardingPlanTriggers(triggers: readonly CravingTrigger[]): CravingTrigger[] {
  return triggers.filter((t) => t !== 'other').slice(0, ONBOARDING_PLAN_LIMIT)
}

/**
 * The plans onboarding keeps: one per trigger that has a plan row now. A plan
 * made earlier for a trigger that was un-picked, or pushed past the first
 * picks, is not on the screen any more, so it is neither pledged nor saved.
 */
export function onboardingPlans(triggers: readonly CravingTrigger[], plans: Plans): Plans {
  const out: Plans = {}
  for (const t of onboardingPlanTriggers(triggers)) {
    const tactic = plans[t]
    if (tactic) out[t] = tactic
  }
  return out
}

/** "When stress hits, I'll take a walk." */
export function planSentence(trigger: CravingTrigger, tactic: Tactic): string {
  return `When ${triggerInfo(trigger).moment}, I'll ${TACTIC_ACTION[tactic]}.`
}

/** "When stress hits, I'll…" (the prompt before a pick). */
export function planPrompt(trigger: CravingTrigger): string {
  return `When ${triggerInfo(trigger).moment}, I'll…`
}

/** Drops anything stored that no longer names a known trigger or tactic. */
export function sanitizePlans(raw: unknown): Plans {
  if (!raw || typeof raw !== 'object') return {}
  const out: Plans = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (isCravingTrigger(k) && isTactic(v)) out[k] = v
  }
  return out
}

/** A copy with one plan set, or removed when `tactic` is null. */
export function withPlan(plans: Plans, trigger: CravingTrigger, tactic: Tactic | null): Plans {
  const next = { ...plans }
  if (tactic) next[trigger] = tactic
  else delete next[trigger]
  return next
}

/**
 * "I'm craving": the tactic to select after the trigger changes. A tactic the
 * user tapped stays; one that came from a plan follows the new trigger's plan
 * (or clears when it has none).
 */
export function tacticForTrigger(
  current: Tactic | null,
  currentFromPlan: boolean,
  plannedForNewTrigger: Tactic | undefined,
): { tactic: Tactic | null; fromPlan: boolean } {
  if (current !== null && !currentFromPlan) return { tactic: current, fromPlan: false }
  const tactic = plannedForNewTrigger ?? null
  return { tactic, fromPlan: tactic !== null }
}
