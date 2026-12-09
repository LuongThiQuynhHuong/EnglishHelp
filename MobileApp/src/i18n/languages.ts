import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';

import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES, type Language } from '@/config/constants';
import { STORAGE_KEYS } from '@/config/storageKeys';

export function isSupportedLanguage(value: string): value is Language {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

/** Narrows a free-form language tag (e.g. "en-US", "vi-VN") to a supported language. */
export function toSupportedLanguage(value: string | null | undefined): Language {
  const base = value?.split('-')[0]?.toLowerCase() ?? '';
  return isSupportedLanguage(base) ? base : DEFAULT_LANGUAGE;
}

/**
 * The phone's preferred supported language, used when nothing else is known yet (first launch,
 * before sign-in). The backend setting and the stored hint both win over it.
 */
export function getDeviceLanguage(): Language {
  const supported = getLocales()
    .map((locale) => locale.languageCode)
    .find((code): code is Language => code !== null && isSupportedLanguage(code));
  return supported ?? DEFAULT_LANGUAGE;
}

// Storage access is wrapped because it can fail (storage full, native module unavailable). The
// hint is optional, so failures are ignored rather than surfaced.
export async function readLanguageHint(): Promise<Language | undefined> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEYS.languageHint);
    return stored !== null && isSupportedLanguage(stored) ? stored : undefined;
  } catch {
    return undefined;
  }
}

export async function writeLanguageHint(language: Language): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.languageHint, language);
  } catch {
    // Storage unavailable: the next start simply falls back to the device language.
  }
}
