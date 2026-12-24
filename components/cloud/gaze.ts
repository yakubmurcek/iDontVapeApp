/**
 * The cloud notices your finger: the root layout reports every touch here
 * (`touchWatch`), and each cloud on screen turns its eyes and leans that way for
 * a moment. Watching never claims the touch, so scrolling and buttons are
 * untouched. Nothing about a touch is stored or sent anywhere.
 */
import { type RefObject, useEffect, useMemo } from 'react'
import type { GestureResponderEvent, View } from 'react-native'
import {
  type SharedValue,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
} from 'react-native-reanimated'

import { aimAt } from '@/utils/cloudLife'

type Watcher = (x: number, y: number) => void
const watchers = new Set<Watcher>()

/** A drag reports at most this often. */
const EVERY_MS = 70
let last = 0

function notice(e: GestureResponderEvent) {
  const { pageX, pageY } = e.nativeEvent
  for (const watch of watchers) watch(pageX, pageY)
}

/** Spread on the view around the whole app. */
export const touchWatch = {
  onTouchStart: notice,
  onTouchMove: (e: GestureResponderEvent) => {
    const now = Date.now()
    if (now - last < EVERY_MS) return
    last = now
    notice(e)
  },
}

/** How long it keeps looking after the last touch. */
const HOLD_MS = 900
const TURN = { stiffness: 190, damping: 17, mass: 0.7 }

export interface Look {
  x: SharedValue<number>
  y: SharedValue<number>
}

/** Where the cloud in `ref` looks, -1..1 each way (y down), while `on`. */
export function useGaze(ref: RefObject<View | null>, on: boolean): Look {
  const x = useSharedValue(0)
  const y = useSharedValue(0)
  useEffect(() => {
    if (!on) return
    const watch: Watcher = (touchX, touchY) => {
      ref.current?.measureInWindow((left, top, width, height) => {
        if (!width) return
        const to = aimAt(touchX - (left + width / 2), touchY - (top + height * 0.55))
        const glance = (n: number) =>
          withSequence(withSpring(n, TURN), withDelay(HOLD_MS, withSpring(0, TURN)))
        x.value = glance(to.x)
        y.value = glance(to.y)
      })
    }
    watchers.add(watch)
    return () => {
      watchers.delete(watch)
      x.value = withSpring(0)
      y.value = withSpring(0)
    }
  }, [on, ref, x, y])
  return useMemo(() => ({ x, y }), [x, y])
}
