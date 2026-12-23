/**
 * External links.
 *
 * PRIVACY_POLICY_URL is the single canonical hosted policy: PRIVACY_POLICY.md
 * (the source of truth) rendered by scripts/build-legal-page.sh and served by
 * the Cloudflare worker `idontvape-legal`. Re-publish after editing the policy
 * with `scripts/deploy-legal-site.sh`. Surfaced in Settings + the analytics consent prompt,
 * and the same URL is set in App Store Connect and on the paywall.
 */
export const PRIVACY_POLICY_URL = 'https://idontvape.jakubmurcek.com/privacy'

/** Apple's standard licence agreement, which the app uses as its terms of use. */
export const TERMS_OF_USE_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/'

/** Where "Write to Jakub" goes. The same address is on the support page and in the policy. */
export const SUPPORT_EMAIL = 'jakubmurcek@icloud.com'

export const MANAGE_SUBSCRIPTIONS_URL = 'https://apps.apple.com/account/subscriptions'
