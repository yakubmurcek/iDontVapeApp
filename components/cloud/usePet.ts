/**
 * Petting the cloud: hold it and it purrs, a soft haptic every PURR_MS until
 * the finger lifts. Shared by the Today hero and CloudBuddy.
 *
 * The purr stops on release, on unmount, and after MAX_PURR_MS so a stuck
 * touch can never buzz forever.
 */
import * as Haptics from 'expo-haptics'
import { useCallback, useEffect, useRef, useState } from 'react'

const PURR_MS = 90
const MAX_PURR_MS = 8000

export function usePet({ onStart, onEnd }: { onStart?: () => void; onEnd?: () => void } = {}) {
  const [petting, setPetting] = useState(false)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const cap = useRef<ReturnType<typeof setTimeout> | null>(null)
  const ends = useRef(onEnd)
  ends.current = onEnd

  const clear = useCallback(() => {
    if (timer.current) clearInterval(timer.current)
    if (cap.current) clearTimeout(cap.current)
    timer.current = null
    cap.current = null
  }, [])

  const stop = useCallback(() => {
    if (!timer.current) return
    clear()
    setPetting(false)
    ends.current?.()
  }, [clear])

  const start = useCallback(() => {
    clear()
    setPetting(true)
    onStart?.()
    const buzz = () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {})
    buzz()
    timer.current = setInterval(buzz, PURR_MS)
    cap.current = setTimeout(stop, MAX_PURR_MS)
  }, [clear, onStart, stop])

  useEffect(() => clear, [clear])

  return { petting, start, stop }
}
