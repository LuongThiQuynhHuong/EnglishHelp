import type { ExpoConfig } from 'expo/config';

import NATIVE_TEXT_EN from './native-locales/en.json';

/**
 * Expo app configuration (replaces app.json so build-time values can come from `.env`).
 *
 * Native folders (android/, ios/) are generated from this file (Continuous Native Generation):
 * change native behavior here or through config plugins, never by editing generated folders.
 */

const APP_NAME = 'English Helper';
const APP_SLUG = 'english-helper';
/** Deep-link scheme (englishhelper://…); Expo Router needs one for linking. */
const APP_SCHEME = 'englishhelper';
/** Android package / iOS bundle id. Google Sign-In's Android OAuth client is bound to it. */
const APP_ID = 'com.englishhelper.mobile';
const ICON_BACKGROUND = '#F6F8F3';

/**
 * The local backend is plain HTTP by default (Backend/AI/Rules/local-setup.md). Android 9+ blocks
 * cleartext traffic in native builds unless it is allowed, so it is allowed exactly when the
 * configured API URL is http:// (emulator or LAN development); an https:// API keeps it blocked.
 */
const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? '';
const allowsCleartextHttp = !apiBaseUrl.startsWith('https://');

/**
 * Text the operating system shows for us (iOS permission prompts) cannot go through i18next: it
 * lives in the native project. English is the default; `locales` adds the other languages.
 * Android draws its own permission dialogs in the phone's language.
 */
const NATIVE_LOCALES = {
  en: './native-locales/en.json',
  vi: './native-locales/vi.json',
};

const config: ExpoConfig = {
  name: APP_NAME,
  slug: APP_SLUG,
  scheme: APP_SCHEME,
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  ios: {
    bundleIdentifier: APP_ID,
    supportsTablet: true,
  },
  android: {
    package: APP_ID,
    adaptiveIcon: {
      backgroundColor: ICON_BACKGROUND,
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  locales: NATIVE_LOCALES,
  plugins: [
    'expo-router',
    'expo-asset',
    'expo-localization',
    'expo-sharing',
    [
      'expo-image-picker',
      {
        photosPermission: NATIVE_TEXT_EN.NSPhotoLibraryUsageDescription,
        cameraPermission: NATIVE_TEXT_EN.NSCameraUsageDescription,
        // Photos only: never record video, so the app does not ask for the microphone.
        microphonePermission: false,
      },
    ],
    ['expo-build-properties', { android: { usesCleartextTraffic: allowsCleartextHttp } }],
  ],
  experiments: {
    typedRoutes: true,
  },
};

export default config;
