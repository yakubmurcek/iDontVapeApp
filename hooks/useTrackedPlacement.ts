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
 * `analyticsParams` dimensions the caller passed. `trigger` and
 * `analyticsParams` never reach Superwall: expo-superwall has no consent API,
 * so anything health-derived must go here rather than in `params`.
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
  /**
   * Analytics-only dimensions for the PostHog funnel events. Not sent to
   * Superwall (see the file header): health-derived values belong here, not
   * in `params`. Paywall templates can only render variables defined on the
   * Superwall dashboard, so unknown ones render empty; no live campaign
   * interpolates these values (verified against project records 2026-08-01).
   */
  analyticsParams?: AnalyticsProperties
}

/**
 * Pure split of the caller's args into the two legs of this hook: what
 * expo-superwall receives and what stays PostHog-only. Exported for tests,
 * since it is the exact contract that keeps `trigger` and `analyticsParams`
 * out of the SDK call (expo-superwall has no consent API).
 */
export function splitTrackedArgs(args: TrackedRegisterArgs): {
  superwallArgs: RegisterPlacementArgs
  trigger?: string
  analyticsParams?: AnalyticsProperties
} {
  const { trigger, analyticsParams, ...superwallArgs } = args
  return { superwallArgs, trigger, analyticsParams }
}

/** Context captured at register() time, read back in the lifecycle callbacks. */
interface PlacementContext {
  placement: string
  trigger?: string
  params?: Record<string, unknown>
  analyticsParams?: AnalyticsProperties
}

/**
 * Build the base analytics props shared by every funnel event for a given
 * presentation. Dimensions are spread last so they surface as event properties.
 */
function baseProps(ctx: PlacementContext): AnalyticsProperties {
  return {
    placement: ctx.placement,
    trigger: ctx.trigger ?? null,
    ...(ctx.params as AnalyticsProperties | undefined),
    ...ctx.analyticsParams,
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
    (args: TrackedRegisterArgs) => {
      const { superwallArgs, trigger, analyticsParams } = splitTrackedArgs(args)
      contextRef.current = {
        placement: superwallArgs.placement,
        trigger,
        params: superwallArgs.params,
        analyticsParams,
      }
      track(ANALYTICS_EVENTS.paywallTriggered, baseProps(contextRef.current))
      // `superwallArgs` carries only the SDK-native keys (see splitTrackedArgs);
      // the PostHog leg reads trigger / analyticsParams back via contextRef.
      return rawRegister(superwallArgs)
    },
    [rawRegister],
  )

  return { registerPlacement, state } as const
}
