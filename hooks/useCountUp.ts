import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

/**
 * Counts from 0 (first show) or the previous value up to `target`, easing out,
 * so numbers feel alive when a screen opens. Reduce Motion: jumps straight to
 * the target. Returns the number to display.
 */
export function useCountUp(target: number, durationMs = 900): number {
  const safe = Number.isFinite(target) ? target : 0
  const [shown, setShown] = useState(0)
  const from = useRef(0)

  useEffect(() => {
    let frame = 0
    let cancelled = false
    const start = from.current
    const run = (reduce: boolean) => {
      if (cancelled) return
      if (reduce || start === safe) {
        from.current = safe
        setShown(safe)
        return
      }
      const t0 = Date.now()
      const tick = () => {
        if (cancelled) return
        const p = Math.min(1, (Date.now() - t0) / durationMs)
        const eased = 1 - Math.pow(1 - p, 3)
        const value = start + (safe - start) * eased
        // Remember where we are, so a target change mid-run continues from here.
        from.current = value
        setShown(value)
        if (p < 1) frame = requestAnimationFrame(tick)
        else from.current = safe
      }
      frame = requestAnimationFrame(tick)
    }
    AccessibilityInfo.isReduceMotionEnabled()
      .then(run)
      .catch(() => run(false))
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
    }
  }, [safe, durationMs])

  return shown
}
