/**
 * StoreKit 2's current entitlements, read by our own small native module
 * (ios/StoreEntitlementModule.swift explains why expo-iap's read is not used).
 * Null when the native module is missing (web, Expo Go, Android): the caller
 * falls back to expo-iap.
 */
import { requireOptionalNativeModule } from 'expo'

export interface StoreEntitlement {
  productId: string
  /** Epoch ms; absent for non-expiring products. May be past during a billing grace period. */
  expiresAt?: number
}

interface StoreEntitlementNative {
  currentEntitlements(): Promise<StoreEntitlement[]>
}

const native = requireOptionalNativeModule<StoreEntitlementNative>('StoreEntitlement')

export function readCurrentEntitlements(): Promise<StoreEntitlement[]> | null {
  return native ? native.currentEntitlements() : null
}
