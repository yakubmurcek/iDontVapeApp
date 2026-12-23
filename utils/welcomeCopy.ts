/**
 * The small print under Start on the welcome screen: what is free, and what it
 * costs after that (Jakub, 2026-12-23: the price is never a surprise on day 4).
 *
 * The free days are not an Apple trial, so no card is needed and nothing is
 * charged on its own when they end. The app does lock then, and the line says it.
 * Prices are StoreKit's own strings. If they are missing the line says it is
 * paid without a number: better no price than a wrong one.
 */
import type { Plan, SubscriptionStatus } from '@/utils/purchases'
import { FREE_WINDOW_HOURS } from '@/utils/quit'

const FREE_DAYS = FREE_WINDOW_HOURS / 24

export function welcomeFinePrint({
  hoursLeft,
  plans,
  status,
}: {
  /** Free hours left on this iPhone, or null when it never set up the app. */
  hoursLeft: number | null
  plans: readonly Plan[]
  status: SubscriptionStatus
}): string {
  // Already paying (a reinstall): neither the free days nor the price apply.
  if (status === 'ACTIVE') return '5 short questions.'

  const price = priceText(plans)
  // "Keep using it": without a plan the app locks, so never word it as optional.
  if (hoursLeft !== null && hoursLeft <= 0) {
    const used = `You've used the ${FREE_DAYS} free days on this iPhone.`
    const next = price ? `To keep using it: ${price}.` : 'To keep using it you need a subscription.'
    // StoreKit has not answered: this may be a subscriber who reinstalled.
    const paid = status === 'UNKNOWN' ? " Already subscribed? You won't pay again." : ''
    return `${used} ${next}${paid}`
  }
  const free =
    hoursLeft === null
      ? `Free for ${FREE_DAYS} days, no card needed.`
      : `You still have ${formatFreeLeft(hoursLeft)} free on this iPhone.`
  return `${free} ${
    price ? `To keep using it after that: ${price}.` : 'After that it needs a subscription.'
  }`
}

/** "$7.99 a month or $49.99 a year", or null when StoreKit has given no price. */
function priceText(plans: readonly Plan[]): string | null {
  const parts = (['month', 'year'] as const).flatMap((period) => {
    const plan = plans.find((p) => p.period === period)
    return plan?.displayPrice ? [`${plan.displayPrice} a ${period}`] : []
  })
  return parts.length > 0 ? parts.join(' or ') : null
}

/** Never overstates: 25 hours is "1 day", 47 is "1 day", 1 is "1 hour". */
function formatFreeLeft(hours: number): string {
  if (hours >= 24) {
    const days = Math.floor(hours / 24)
    return days === 1 ? 'about 1 day' : `about ${days} days`
  }
  return hours === 1 ? '1 hour' : `${hours} hours`
}
