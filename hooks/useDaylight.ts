/**
 * The light outside (utils/daylight.ts), for every sky, cloud and sea in the
 * app: one shared clock, looked at once a minute and when the app comes back.
 */
import { SKIES } from '@/constants/Skies'
import { LIGHT_CHECK_MS, lightAt, type Light } from '@/utils/daylight'
import { useSyncExternalStore } from 'react'
import { AppState } from 'react-native'

let light: Light = lightAt(new Date())
const listeners = new Set<() => void>()
let stop: (() => void) | null = null

function look() {
  const next = lightAt(new Date())
  if (next === light) return
  light = next
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!stop) {
    const timer = setInterval(look, LIGHT_CHECK_MS)
    const app = AppState.addEventListener('change', (s) => s === 'active' && look())
    stop = () => {
      clearInterval(timer)
      app.remove()
    }
    look()
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      stop?.()
      stop = null
    }
  }
}

export function useDaylight(): Light {
  return useSyncExternalStore(subscribe, () => light)
}

/** The colours of the sky right now. */
export function useSky() {
  return SKIES[useDaylight()]
}
