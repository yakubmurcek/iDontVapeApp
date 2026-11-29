import { useUserStore } from '@/store/userStore'
import { useEffect, useState } from 'react'

/** True once the persisted user profile has loaded from storage. */
export function useUserHydrated(): boolean {
  const [hydrated, setHydrated] = useState(() => useUserStore.persist.hasHydrated())
  useEffect(() => {
    if (useUserStore.persist.hasHydrated()) setHydrated(true)
    return useUserStore.persist.onFinishHydration(() => setHydrated(true))
  }, [])
  return hydrated
}
