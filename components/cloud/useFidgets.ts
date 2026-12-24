/**
 * Idle life: every several seconds the cloud does something small by itself
 * (utils/cloudLife.ts FIDGETS), never the same thing twice in a row. `run` gets
 * the one to play; it is skipped while `busy` says something else is on.
 */
import { type Fidget, fidgetDelay, pickFidget } from '@/utils/cloudLife'
import { useEffect, useRef } from 'react'

export function useFidgets(
  on: boolean,
  busy: () => boolean,
  run: (f: Fidget) => void,
  snug = false,
) {
  const latest = useRef({ busy, run })
  latest.current = { busy, run }
  const last = useRef<Fidget | null>(null)
  useEffect(() => {
    if (!on) return
    let timer: ReturnType<typeof setTimeout>
    const next = () => {
      timer = setTimeout(() => {
        if (!latest.current.busy()) {
          last.current = pickFidget(last.current, Math.random, snug)
          latest.current.run(last.current)
        }
        next()
      }, fidgetDelay(Math.random))
    }
    next()
    return () => clearTimeout(timer)
  }, [on, snug])
}
