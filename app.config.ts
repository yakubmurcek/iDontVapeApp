import { ConfigContext, ExpoConfig } from 'expo/config'

const IS_DEV = process.env.APP_VARIANT === 'development'

/**
 * Fail the build if a client key the app can't function without is missing.
 *
 * `EXPO_PUBLIC_*` values are inlined at bundle time, so a missing one is
 * silently `undefined` in the shipped app — and `app/_layout.tsx` only warns
 * about it under `__DEV__`, which is exactly where you never see it. On
 * 2026-07-31 a preview build shipped with no Superwall key (`.env.local` is
 * gitignored and EAS builds from the git archive, so nothing reached the
 * build): the SDK never configured, entitlement never resolved, and the hard
 * paywall gate locked every launch behind "Unable to verify your
 * subscription". In production that is a total lockout of every user.
 *
 * Only enforced on EAS builds — local dev without a key still runs.
 */
if (process.env.EAS_BUILD === 'true' && !process.env.EXPO_PUBLIC_SUPERWALL_IOS_KEY) {
  throw new Error(
    'EXPO_PUBLIC_SUPERWALL_IOS_KEY is not set for this EAS build.\n' +
      'The hard paywall gate would lock every user out of the app.\n' +
      'Fix: eas env:create --environment <preview|production> ' +
      '--name EXPO_PUBLIC_SUPERWALL_IOS_KEY --value <pk_...> --visibility plaintext',
  )
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: IS_DEV ? "I Don't Vape (Dev)" : "I Don't Vape",
  slug: 'iDontVape',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'idontvape',
  userInterfaceStyle: 'dark',
  newArchEnabled: true,
  splash: {
    image: './assets/images/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#0D0D12',
  },
  ios: {
    supportsTablet: false,
    bundleIdentifier: IS_DEV ? 'com.ykbmrck.idontvape.dev' : 'com.ykbmrck.idontvape',
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      // Dev only: allow cleartext HTTP to the Metro bundler over Tailscale.
      // NSAllowsLocalNetworking covers RFC1918 LAN IPs but NOT Tailscale's
      // 100.64.0.0/10 (CGNAT) range, so a stable Tailscale host needs arbitrary
      // loads. Gated on IS_DEV so production builds keep ATS fully enforced.
      ...(IS_DEV
        ? {
            NSAppTransportSecurity: {
              NSAllowsArbitraryLoads: true,
              NSAllowsLocalNetworking: true,
            },
          }
        : {}),
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-icon.png',
      backgroundColor: '#0D0D12',
    },
    package: IS_DEV ? 'com.ykbmrck.idontvape.dev' : 'com.ykbmrck.idontvape',
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
  },

  plugins: [
    'expo-router',
    'expo-localization',
    [
      '@sentry/react-native/expo',
      {
        // EU region org — keep source map / dSYM uploads on the EU instance.
        url: 'https://de.sentry.io/',
        organization: 'maxum',
        project: 'idontvape',
        // NOTE: source-map upload is NOT gated here. The @sentry/react-native
        // Expo plugin only reads `authToken`/`experimental_android`; the Xcode
        // bundle phase always runs `sentry-cli` upload unless the build env sets
        // SENTRY_DISABLE_AUTO_UPLOAD=true. Dev builds set that var in eas.json
        // (Debug JS is already readable); release builds upload using a
        // build-time SENTRY_AUTH_TOKEN (EAS env var — never committed).
      },
    ],
    [
      'expo-build-properties',
      {
        android: {
          minSdkVersion: 21,
        },
        ios: {
          deploymentTarget: '15.1',
        },
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    router: {},
    eas: {
      projectId: 'cb53c7ab-07f7-41c1-a417-7df673cbeba6',
    },
  },
})
