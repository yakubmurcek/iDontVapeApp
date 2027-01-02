import { type Href, useRouter } from 'expo-router'
import { useCallback, useRef } from 'react'

/** Leaves this screen, once: a second tap while it slides away would close the one under it too. */
export function useCloseOnce(fallback: Href = '/(main)'): () => void {
  const router = useRouter()
  const closed = useRef(false)
  return useCallback(() => {
    if (closed.current) return
    closed.current = true
    if (router.canGoBack()) router.back()
    else router.replace(fallback)
  }, [router, fallback])
}
