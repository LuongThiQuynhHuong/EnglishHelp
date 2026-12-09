/**
 * AsyncStorage keys. Only non-sensitive hints are stored on the device: the session is an
 * HttpOnly cookie kept by the native cookie jar, and all user data lives on the backend.
 */
export const STORAGE_KEYS = {
  /**
   * Last-used language. A startup HINT only (avoids an English flash for Vietnamese users before
   * /settings loads); the backend value always wins.
   */
  languageHint: 'englishHelper.languageHint',
} as const;
