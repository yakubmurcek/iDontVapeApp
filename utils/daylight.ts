/**
 * What the light is like outside right now, from the phone's clock alone: no
 * location, no permission. Pure; the app reads it through hooks/useDaylight.ts.
 */

export type Light = 'dawn' | 'day' | 'dusk' | 'night'

const MIN = 60_000
const DAY = 86_400_000
/** Half a day of daylight at an equinox, in hours (a little over 6: refraction). */
const HALF_DAY_H = 6.1
/**
 * How much longer (summer) or shorter (winter) that half gets. Places that
 * change their clocks are far enough from the equator for real seasons (about
 * 50 degrees fits Prague to a few minutes); the others get milder ones.
 */
const SEASON_H = { changesClocks: 1.95, fixedClock: 0.8 }

/** Hours of local clock time when the sun comes up and goes down, roughly. */
export function sunTimes(now: Date): { rise: number; set: number } {
  const year = now.getFullYear()
  // Minutes behind UTC, so the smaller one is summer time.
  const january = new Date(year, 0, 1).getTimezoneOffset()
  const july = new Date(year, 6, 1).getTimezoneOffset()
  const changes = january !== july
  const south = january < july
  // Around the December solstice this is -1 in the north.
  const day = (now.getTime() - Date.UTC(year, 0, 1)) / DAY
  const season = Math.cos((2 * Math.PI * (day - 172)) / 365.25) * (south ? -1 : 1)
  const half = HALF_DAY_H + season * (changes ? SEASON_H.changesClocks : SEASON_H.fixedClock)
  const summerTime = (Math.max(january, july) - now.getTimezoneOffset()) / 60
  const noon = 12 + summerTime
  return { rise: noon - half, set: noon + half }
}

export function lightAt(now: Date): Light {
  const { rise, set } = sunTimes(now)
  const hour = now.getHours() + now.getMinutes() / 60
  if (hour < rise - 0.75 || hour >= set + 0.75) return 'night'
  if (hour < rise + 1) return 'dawn'
  if (hour >= set - 1.25) return 'dusk'
  return 'day'
}

/** How often the light is looked at again while the app is open. */
export const LIGHT_CHECK_MS = MIN

const LUNATION_DAYS = 29.530588
const A_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14)

/** The moon tonight: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
export function moonPhase(now: Date): number {
  const turns = (now.getTime() - A_NEW_MOON) / DAY / LUNATION_DAYS
  return turns - Math.floor(turns)
}

/** The lit part of a moon of radius `r` around 0,0, as an SVG path (lit on the right while it grows). */
export function moonPath(phase: number, r: number): string {
  const growing = phase <= 0.5
  const p = growing ? phase : 1 - phase
  const edge = Math.abs(Math.cos(2 * Math.PI * p)) * r
  const side = growing ? 1 : 0
  const bulge = p < 0.25 ? 1 - side : side
  return `M0 ${-r}A${r} ${r} 0 0 ${side} 0 ${r}A${edge.toFixed(2)} ${r} 0 0 ${bulge} 0 ${-r}Z`
}
