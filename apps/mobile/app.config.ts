import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * app.json plus what depends on environment variables. Google sign-in's native setup needs the
 * iOS OAuth client id, so its config plugin is only added once that id is set.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  const plugins = [...(config.plugins ?? [])];
  if (iosClientId) {
    // 123-abc.apps.googleusercontent.com → com.googleusercontent.apps.123-abc
    const iosUrlScheme = `com.googleusercontent.apps.${iosClientId.replace('.apps.googleusercontent.com', '')}`;
    plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme }]);
  }
  return { ...(config as ExpoConfig), plugins };
};
