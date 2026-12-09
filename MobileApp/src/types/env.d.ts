// Expo's environment typings (process.env, require). Expo also writes them to the git-ignored
// expo-env.d.ts on `expo start`; referencing them here keeps `npm run typecheck` working on a
// fresh clone before the dev server ever ran.
/// <reference types="expo/types" />

declare namespace NodeJS {
  /** The EXPO_PUBLIC_* variables this app reads (validated in src/config/env.ts). */
  interface ProcessEnv {
    readonly EXPO_PUBLIC_API_BASE_URL?: string;
    readonly EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?: string;
  }
}
