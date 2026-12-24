/**
 * The craving countdown that is running, if any. In memory only: it lives 15
 * minutes at most, and it is never history (a beaten craving is a log entry).
 * Kept out of the SOS sheet so swiping the sheet away does not restart it.
 */
import { sosStart } from '@/utils/sos'
import { create } from 'zustand'

interface SosState {
  startedAt: number | null
  /** Resume the running countdown or start one; returns its start. */
  begin: () => number
  /** The craving ended: beaten, or a slip was logged. */
  end: () => void
}

export const useSosStore = create<SosState>()((set, get) => ({
  startedAt: null,
  begin: () => {
    const startedAt = sosStart(get().startedAt, Date.now())
    set({ startedAt })
    return startedAt
  },
  end: () => set({ startedAt: null }),
}))
