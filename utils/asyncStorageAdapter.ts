/**
 * Shared AsyncStorage adapter for Zustand persist middleware.
 *
 * A failed read is never reported as "nothing saved": the stores would start
 * from their defaults and the next change would write those over the user's
 * whole history. A read is retried, then rejected (the store stays
 * un-hydrated), and until that key is read or removed nothing is written to it.
 * The app is covered meanwhile (components/StorageGate.tsx), so nothing can be
 * entered that would then be lost.
 */

import AsyncStorage from '@react-native-async-storage/async-storage'
import { StateStorage } from 'zustand/middleware'

/** Waits before each new try at a failed read, write or removal. */
const RETRY_DELAYS_MS = [50, 250]
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Keys whose last read failed, so what they hold is unknown. */
const unreadable = new Set<string>()
/** The unreadable keys whose retries have run out too: what the user is told about. */
const givenUp = new Set<string>()
/** Keys that were read but hold no usable data (cut off or damaged), with their text. */
const damaged = new Map<string, string>()
const listeners = new Set<() => void>()

/** Newest write or removal per key, so a retry never puts an older value back. */
const newest = new Map<string, number>()
/** Writes in progress, and whether each key's newest one failed. */
const writing = new Map<string, Promise<void>>()
const failedWrites = new Set<string>()

function setGivenUp(name: string, failed: boolean) {
  if (failed === givenUp.has(name)) return
  if (failed) givenUp.add(name)
  else givenUp.delete(name)
  listeners.forEach((listener) => listener())
}

function readable(name: string) {
  damaged.delete(name)
  unreadable.delete(name)
  setGivenUp(name, false)
}

function supersede(name: string): number {
  const turn = (newest.get(name) ?? 0) + 1
  newest.set(name, turn)
  return turn
}

/** Could some saved data not be read, even after the retries? */
export function hasUnreadableData(): boolean {
  return givenUp.size > 0
}

export function damagedKeys(): string[] {
  return [...damaged.keys()]
}

export function damagedText(name: string): string | undefined {
  return damaged.get(name)
}

/** Where the text of damaged data is kept when the user starts fresh. */
export const backupKey = (name: string) => `${name}-backup`

/**
 * Give up on a key's damaged data: its text is first added to the backup key,
 * next to any earlier copies. Rejects, with everything still in place, when
 * that copy could not be made.
 */
export async function setAsideDamaged(name: string): Promise<void> {
  const raw = damaged.get(name)
  if (raw === undefined) return
  const key = backupKey(name)
  const before = await AsyncStorage.getItem(key)
  await AsyncStorage.setItem(key, JSON.stringify([...copies(before), raw]))
  await removeStored([name])
}

function copies(stored: string | null): unknown[] {
  if (stored === null) return []
  try {
    const parsed: unknown = JSON.parse(stored)
    return Array.isArray(parsed) ? parsed : [stored]
  } catch {
    return [stored]
  }
}

/** What zustand's persist writes: `{ state: {...}, version }`. */
function isUsable(text: string): boolean {
  try {
    const parsed = JSON.parse(text) as { state?: unknown } | null
    return typeof parsed?.state === 'object' && parsed.state !== null
  } catch {
    return false
  }
}

export function isUnreadable(name: string): boolean {
  return givenUp.has(name)
}

export function onUnreadableDataChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Delete these keys for good. Rejects when storage refuses, so nobody is told it worked. */
export async function removeStored(names: readonly string[]): Promise<void> {
  names.forEach(supersede)
  for (let attempt = 0; ; attempt++) {
    try {
      if (names.length === 1) await AsyncStorage.removeItem(names[0])
      else await AsyncStorage.multiRemove([...names])
      break
    } catch (e) {
      if (__DEV__) console.error('[AsyncStorage] removal failed:', e)
      if (attempt >= RETRY_DELAYS_MS.length) throw e
      await wait(RETRY_DELAYS_MS[attempt])
    }
  }
  names.forEach((name) => {
    failedWrites.delete(name)
    readable(name)
  })
}

/** Wait for this key's writes; rejects when the newest one did not get through. */
export async function writeSettled(name: string): Promise<void> {
  await writing.get(name)
  if (failedWrites.has(name)) throw new Error(`could not save ${name}`)
}

async function write(name: string, value: string, turn: number): Promise<void> {
  for (let attempt = 0; newest.get(name) === turn; attempt++) {
    try {
      await AsyncStorage.setItem(name, value)
      if (newest.get(name) === turn) failedWrites.delete(name)
      return
    } catch (e) {
      if (__DEV__) console.error('[AsyncStorage] setItem failed:', e)
      if (attempt >= RETRY_DELAYS_MS.length) {
        if (newest.get(name) === turn) failedWrites.add(name)
        return
      }
      await wait(RETRY_DELAYS_MS[attempt])
    }
  }
}

export const asyncStorageAdapter: StateStorage = {
  setItem: async (name, value) => {
    if (unreadable.has(name)) {
      if (__DEV__) console.error('[AsyncStorage] not overwriting unreadable data:', name)
      return
    }
    const run = write(name, value, supersede(name))
    writing.set(name, run)
    await run
  },
  getItem: async (name) => {
    let value: string | null
    for (let attempt = 0; ; attempt++) {
      try {
        value = await AsyncStorage.getItem(name)
        break
      } catch (e) {
        unreadable.add(name)
        if (__DEV__) console.error('[AsyncStorage] getItem failed:', e)
        if (attempt >= RETRY_DELAYS_MS.length) {
          setGivenUp(name, true)
          throw e
        }
        await wait(RETRY_DELAYS_MS[attempt])
      }
    }
    if (value !== null && !isUsable(value)) {
      // Reading again gives the same text, so no retries; and no writes over it.
      unreadable.add(name)
      damaged.set(name, value)
      setGivenUp(name, true)
      throw new Error(`damaged data in ${name}`)
    }
    readable(name)
    return value
  },
  removeItem: (name) => removeStored([name]),
}
