import { useEffect, useState } from 'react'
import { AccessibilityInfo, Platform } from 'react-native'

/** True while VoiceOver (or TalkBack) is on: nothing should move by itself then. */
export function useScreenReader(): boolean {
  const [on, setOn] = useState(false)
  useEffect(() => {
    // react-native-web always answers yes; the web build is only for screenshots.
    if (Platform.OS === 'web') return
    let gone = false
    void AccessibilityInfo.isScreenReaderEnabled().then((v) => {
      if (!gone) setOn(v)
    })
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setOn)
    return () => {
      gone = true
      sub?.remove()
    }
  }, [])
  return on
}
