import type { TranslationResources } from './resources';

// Type-safe translation keys: `t('navigation.hmoe')` is a compile error.
// Keys known only at runtime (backend error codes) go through `translateDynamic` in ./index.ts.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: TranslationResources };
  }
}
