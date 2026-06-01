/**
 * useTrackedPlacement — a thin analytics wrapper around expo-superwall's
 * `usePlacement` that instruments the full paywall conversion funnel.
 *
 * Why this exists: call sites used to fire `paywall_shown` *optimistically* at
 * the moment they called `registerPlacement` — before Superwall decided whether
 * a paywall would actually present. That over-counted "shows" (e.g. when the
 * user is already subscribed, or no audience rule matched) and gave us no
 * dismiss/convert/skip signal at all. This hook moves each event to the real
 * lifecycle callback so the funnel is accurate:
 *
 *   paywall_triggered          → registerPlacement() called (intent)
 *   paywall_shown              → onPresent (a paywall actually rendered)
 *   paywall_converted          → onDismiss, result.type === 'purchased'
 *   purchase_restored          → onDismiss, result.type === 'restored'
 *   paywall_dismissed          → onDismiss, result.type === 'declined'
 *   paywall_skipped            → onSkip (holdout / no audience match / not found)
 *
 * Every event carries `placement`, the analytics-only `trigger` label, and any
 * `params` the caller passed (those double as useful analytics dimensions).
 *
 * Rate-limiting (`recordPaywallShown` / `canShowPaywallToday`) deliberately
 * stays at the call sites — this hook is purely additive analytics and does not
 * change presentation or throttling behavior.
 */
import { ANALYTICS_EVENTS, track, type AnalyticsProperties } from '@/utils/analytics'
import {
  usePlacement,
  type PaywallInfo,
  type PaywallResult,
  type PaywallSkippedReason,
  type RegisterPlacementArgs,
  type usePlacementCallbacks,
} from 'expo-superwall'
import { useCallback, useRef } from 'react'

export interface TrackedRegisterArgs extends RegisterPlacementArgs {
  /**
   * Analytics-only label describing *why* this paywall fired
   * (e.g. 'third_resist', 'dashboard_day3'). Not sent to Superwall.
   */
  trigger?: string
}

/** Context captured at register() time, read back in the lifecycle callbacks. */
interface PlacementContext {
  placement: string
  trigger?: string
  params?: Record<string, unknown>
}

/**
 * Build the base analytics props shared by every funnel event for a given
 * presentation. `params` are spread last so they surface as event dimensions.
 */
function baseProps(ctx: PlacementContext): AnalyticsProperties {
  return {
    placement: ctx.placement,
    trigger: ctx.trigger ?? null,
    ...(ctx.params as AnalyticsProperties | undefined),
  }
}

export function useTrackedPlacement(callbacks?: usePlacementCallbacks) {
  // The lifecycle callbacks (onPresent/onDismiss/onSkip) carry no caller
  // context, so we stash the most recent register() args here and read them
  // back when those callbacks fire.
  const contextRef = useRef<PlacementContext>({ placement: '' })

  const { registerPlacement: rawRegister, state } = usePlacement({
    onPresent: (info: PaywallInfo) => {
      track(ANALYTICS_EVENTS.paywallShown, {
        ...baseProps(contextRef.current),
        paywall_name: info.name,
        free_trial_available: info.isFreeTrialAvailable,
      })
      callbacks?.onPresent?.(info)
    },
    onDismiss: (info: PaywallInfo, result: PaywallResult) => {
      const base = { ...baseProps(contextRef.current), paywall_name: info.name }
      if (result.type === 'purchased') {
        track(ANALYTICS_EVENTS.paywallConverted, { ...base, product_id: result.productId })
      } else if (result.type === 'restored') {
        track(ANALYTICS_EVENTS.purchaseRestored, base)
      } else {
        // 'declined' — closed without buying.
        track(ANALYTICS_EVENTS.paywallDismissed, base)
      }
      callbacks?.onDismiss?.(info, result)
    },
    onSkip: (reason: PaywallSkippedReason) => {
      track(ANALYTICS_EVENTS.paywallSkipped, {
        ...baseProps(contextRef.current),
        reason: reason.type,
      })
      callbacks?.onSkip?.(reason)
    },
    onError: (error: string) => {
      // No catalog event maps cleanly to a presentation/SDK error (it's not a
      // purchase failure), so we only forward + dev-warn rather than mislabel.
      if (__DEV__) console.warn('[paywall] presentation error:', error)
      callbacks?.onError?.(error)
    },
  })

  const registerPlacement = useCallback(
    ({ trigger, ...args }: TrackedRegisterArgs) => {
      contextRef.current = { placement: args.placement, trigger, params: args.params }
      track(ANALYTICS_EVENTS.paywallTriggered, baseProps(contextRef.current))
      return rawRegister(args)
    },
    [rawRegister],
  )

  return { registerPlacement, state } as const
}
