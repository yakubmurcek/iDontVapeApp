// TEMP, never commit: UI-thread frame times to the Metro log.
import { useEffect } from 'react'
import { runOnJS, useFrameCallback, useSharedValue } from 'react-native-reanimated'

let route = ''
export const setMeterRoute = (r: string) => {
  route = r
}
const report = (fps: number, worst: number, slow: number, n: number) =>
  console.log(`[meter] ${route} fps=${fps.toFixed(1)} worst=${worst.toFixed(0)}ms slow=${slow}/${n}`)

export function FrameMeterTemp({ path }: { path: string }) {
  useEffect(() => setMeterRoute(path), [path])
  const s = useSharedValue({ n: 0, sum: 0, worst: 0, slow: 0 })
  useFrameCallback((f) => {
    const dt = f.timeSincePreviousFrame
    if (dt == null) return
    const v = s.value
    const next = { n: v.n + 1, sum: v.sum + dt, worst: Math.max(v.worst, dt), slow: v.slow + (dt > 25 ? 1 : 0) }
    if (next.sum >= 2000) {
      runOnJS(report)((1000 * next.n) / next.sum, next.worst, next.slow, next.n)
      s.value = { n: 0, sum: 0, worst: 0, slow: 0 }
    } else s.value = next
  })
  return null
}
