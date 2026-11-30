import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'react-native-reanimated'

/**
 * Counts up to `target`, easing out, so numbers feel alive: from 0 the first
 * time the screen shows, and from the old value when it jumps by 1 or more
 * (a craving beaten). Small drifts (money ticking up by cents) and Reduce
 * Motion show the new value straight away. Returns the number to display.
 */
export function useCountUp(target: number, durationMs = 900): number {
  const safe = Number.isFinite(target) ? target : 0
  const reduceMotion = useReducedMotion()
  const [shown, setShown] = useState(reduceMotion ? safe : 0)
  const from = useRef(reduceMotion ? safe : 0)
  const started = useRef(false)

  useEffect(() => {
    const start = from.current
    const first = !started.current
    started.current = true
    if (reduceMotion || start === safe || (!first && Math.abs(safe - start) < 1)) {
      from.current = safe
      setShown(safe)
      return
    }
    let frame = 0
    const t0 = Date.now()
    const tick = () => {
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
    return () => cancelAnimationFrame(frame)
  }, [safe, durationMs, reduceMotion])

  return shown
}
