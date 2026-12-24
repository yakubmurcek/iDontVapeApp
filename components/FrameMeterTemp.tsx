// TEMP, never merge: drives a tour from inside the app and shows frame stats,
// old drawing (every frame) against new, in the order new old old new.
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Text } from 'react-native'
import { makeMutable, runOnJS, runOnUI, useFrameCallback } from 'react-native-reanimated'

export const forceOld = makeMutable(false)
export const setMeterRoute = (_: string) => {}
const tally = makeMutable({ n: 0, sum: 0, worst: 0, slow: 0 })
let add: (line: string) => void = () => {}
const report = (name: string, n: number, sum: number, worst: number, slow: number) => {
  if (!n) return
  const line = `${name} ${((1000 * n) / sum).toFixed(1)} w${worst.toFixed(0)} s${slow}/${n}`
  console.log(`[meter] ${line}`)
  add(line)
}
const cut = (name: string, old: boolean) =>
  runOnUI(() => {
    'worklet'
    const t = tally.value
    runOnJS(report)(name, t.n, t.sum, t.worst, t.slow)
    tally.value = { n: 0, sum: 0, worst: 0, slow: 0 }
    forceOld.value = old
  })()

let toured = false
function tour() {
  if (toured) return
  toured = true
  const g = globalThis as unknown as Record<string, (() => void) | undefined>
  let t = 6000
  let last = 'boot'
  const step = (name: string, old: boolean, run: () => void, ms: number) => {
    const before = last
    last = `${old ? 'OLD' : 'new'} ${name}`
    setTimeout(() => {
      cut(before, old)
      run()
    }, t)
    t += ms
  }
  for (const old of [false, true, true, false]) {
    step('rest', old, () => {}, 4000)
    step('tap', old, () => g.__tap?.(), 2500)
    step('pet', old, () => g.__pet?.(), 2500)
    step('petend', old, () => g.__petEnd?.(), 2000)
    step('settings', old, () => router.push('/settings' as never), 3500)
    step('back', old, () => router.back(), 2000)
    step('sos', old, () => router.push('/sos' as never), 4500)
    step('back2', old, () => router.back(), 2000)
  }
  step('END', false, () => {}, 0)
}

export function FrameMeterTemp({ path }: { path: string }) {
  const [lines, setLines] = useState<string[]>([])
  useEffect(() => {
    add = (l) => setLines((p) => [...p, l])
    if (path === '/') tour()
  }, [path])
  useFrameCallback((f) => {
    const dt = f.timeSincePreviousFrame
    if (dt == null) return
    const v = tally.value
    tally.value = {
      n: v.n + 1,
      sum: v.sum + dt,
      worst: Math.max(v.worst, dt),
      slow: v.slow + (dt > 25 ? 1 : 0),
    }
  })
  if (lines.length < 33) return null
  return (
    <Text
      style={{
        position: 'absolute',
        zIndex: 99,
        top: 60,
        left: 8,
        right: 8,
        fontSize: 14,
        lineHeight: 19,
        color: '#FFF',
        backgroundColor: '#000',
      }}
    >
      {lines.join('\n')}
    </Text>
  )
}
