import { ConfigContext, ExpoConfig } from 'expo/config'

const IS_DEV = process.env.APP_VARIANT === 'development'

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
    // Night.skyTop, so the launch screen runs straight into the home sky.
    backgroundColor: '#0D1D49',
  },
  ios: {
    supportsTablet: false,
    bundleIdentifier: IS_DEV ? 'com.ykbmrck.idontvape.dev' : 'com.ykbmrck.idontvape',
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      // "Save Image" in the share sheet (Share my progress). Without this key
      // iOS kills the app when someone taps it.
      NSPhotoLibraryAddUsageDescription:
        'Saves the picture of your progress to your photos when you tap Save Image.',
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
      backgroundColor: '#0D1D49',
    },
    package: IS_DEV ? 'com.ykbmrck.idontvape.dev' : 'com.ykbmrck.idontvape',
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
  },

  plugins: [
    'expo-router',
    'expo-localization',
    'expo-iap',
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
