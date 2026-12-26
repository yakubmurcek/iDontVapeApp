import { dataReady, onDataReadyChange } from '@/utils/storageRecovery'
import { useSyncExternalStore } from 'react'

/** False while saved data is loading or could not be opened (components/StorageGate.tsx). */
export function useDataReady(): boolean {
  return useSyncExternalStore(onDataReadyChange, dataReady)
}
