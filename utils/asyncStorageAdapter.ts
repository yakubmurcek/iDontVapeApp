/**
 * Shared AsyncStorage adapter for Zustand persist middleware.
 *
 * A failed read is never reported as "nothing saved": the stores would start
 * from their defaults and the next change would write those over the user's
 * whole history. A read is retried, then rejected (the store stays
 * un-hydrated), and until that key is read or removed nothing is written to it.
 */

import AsyncStorage from '@react-native-async-storage/async-storage'
import { StateStorage } from 'zustand/middleware'

/** Waits before each new try at a failed read. */
const RETRY_DELAYS_MS = [50, 250]

/** Keys whose last read failed, so what they hold is unknown. */
const unreadable = new Set<string>()

export const asyncStorageAdapter: StateStorage = {
  setItem: async (name, value) => {
    if (unreadable.has(name)) {
      if (__DEV__) console.error('[AsyncStorage] not overwriting unreadable data:', name)
      return
    }
    try {
      await AsyncStorage.setItem(name, value)
    } catch (e) {
      if (__DEV__) console.error('[AsyncStorage] setItem failed:', e)
    }
  },
  getItem: async (name) => {
    for (let attempt = 0; ; attempt++) {
      try {
        const value = await AsyncStorage.getItem(name)
        unreadable.delete(name)
        return value
      } catch (e) {
        unreadable.add(name)
        if (__DEV__) console.error('[AsyncStorage] getItem failed:', e)
        if (attempt >= RETRY_DELAYS_MS.length) throw e
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]))
      }
    }
  },
  removeItem: async (name) => {
    try {
      await AsyncStorage.removeItem(name)
      unreadable.delete(name)
    } catch (e) {
      if (__DEV__) console.error('[AsyncStorage] removeItem failed:', e)
    }
  },
}
