import ExpoModulesCore
import StoreKit

/// Reads Apple's own record of what this Apple ID is entitled to, for the app's
/// paywall gate (store/subscriptionStore.ts).
///
/// Why our own module and not expo-iap's getActiveSubscriptions: expo-iap
/// (OpenIAP 3.0.1) refuses every call when `AppStore.canMakePayments` is false
/// (Screen Time purchase limits), which would lock out a family-shared
/// subscriber; and it marks a subscription inactive once its expiry date has
/// passed, which locks out a payer in Apple's billing grace period.
/// `Transaction.currentEntitlements` has neither problem: it lists the latest
/// transaction of every subscription that is subscribed or in its grace
/// period, works offline from StoreKit's cache, and needs no payment ability.
public class StoreEntitlementModule: Module {
  public func definition() -> ModuleDefinition {
    Name("StoreEntitlement")

    AsyncFunction("currentEntitlements") { () async -> [[String: Any]] in
      var entitlements: [[String: Any]] = []
      for await result in Transaction.currentEntitlements {
        // Only transactions whose signature StoreKit verified on this device.
        guard case .verified(let transaction) = result else { continue }
        // Refunded or revoked (e.g. left Family Sharing): no access.
        if transaction.revocationDate != nil { continue }
        var entry: [String: Any] = ["productId": transaction.productID]
        if let expires = transaction.expirationDate {
          entry["expiresAt"] = expires.timeIntervalSince1970 * 1000
        }
        entitlements.append(entry)
      }
      return entitlements
    }
  }
}
