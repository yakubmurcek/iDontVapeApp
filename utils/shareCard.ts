/**
 * shareCard — capture an off-screen <View ref={...}> as an image and hand it
 * to the platform share sheet.
 *
 * Why expo-sharing instead of React Native's Share API: image sharing on
 * Android via `Share.share({ url })` is unreliable (depends on app-specific
 * FileProvider config). `Sharing.shareAsync(uri)` handles the FileProvider
 * dance internally and works consistently on both platforms.
 *
 * Why 1080×1920: the share card renders at 360×640 logical px and is captured
 * at 1080×1920, the conventional Instagram Stories / TikTok portrait
 * resolution. Higher scales (3) double file size for a barely-perceptible
 * quality bump on the destination platforms.
 */

import * as Sharing from 'expo-sharing'
import type { View } from 'react-native'
import { captureRef } from 'react-native-view-shot'

export interface CaptureAndShareResult {
  /** True if the capture succeeded AND the share sheet opened. False on
   *  any error (capture failure, sharing unavailable, user system error). */
  shared: boolean
  /** When `shared` is false, the error string for telemetry. Never thrown. */
  error?: string
}

/**
 * Capture the given view ref as a PNG and open the system share sheet.
 *
 * The function never throws — failure paths return `{ shared: false, error }`
 * so the caller can decide whether to surface a toast or silently swallow.
 * A user dismissing the share sheet without choosing a target counts as
 * "shared" — there's no reliable way to detect dismissal vs. selection
 * across platforms, and counting attempted shares is the right metric.
 */
export async function captureAndShare(
  ref: React.RefObject<View | null>,
): Promise<CaptureAndShareResult> {
  if (!ref.current) {
    return { shared: false, error: 'ref not mounted' }
  }

  let uri: string
  try {
    uri = await captureRef(ref, {
      format: 'png',
      quality: 1,
      result: 'tmpfile',
      width: 1080,
      height: 1920,
    })
  } catch (err) {
    return {
      shared: false,
      error: `capture failed: ${err instanceof Error ? err.message : String(err)}`,
    }
  }

  // Sharing.isAvailableAsync returns false on ancient Android / restricted
  // simulator environments. Guard so we don't crash on those.
  try {
    const available = await Sharing.isAvailableAsync()
    if (!available) {
      return { shared: false, error: 'sharing not available on this device' }
    }
  } catch (err) {
    return {
      shared: false,
      error: `availability check failed: ${err instanceof Error ? err.message : String(err)}`,
    }
  }

  try {
    await Sharing.shareAsync(uri, {
      mimeType: 'image/png',
      dialogTitle: 'Share your progress',
      UTI: 'public.png',
    })
    return { shared: true }
  } catch (err) {
    return {
      shared: false,
      error: `share failed: ${err instanceof Error ? err.message : String(err)}`,
    }
  }
}
