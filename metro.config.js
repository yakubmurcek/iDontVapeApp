// Metro config — wraps Expo's default config with Sentry's serializer so that
// source maps carry a Debug ID, letting Sentry symbolicate minified stack
// traces. Generated per the @sentry/react-native Expo setup. If NativeWind or
// other Metro transformers are ever adopted, compose them around this call.
const { getSentryExpoConfig } = require('@sentry/react-native/metro')

const config = getSentryExpoConfig(__dirname)

module.exports = config
