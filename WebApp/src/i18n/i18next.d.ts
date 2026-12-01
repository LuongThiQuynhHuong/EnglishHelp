import type { TranslationResources } from './resources.ts';

// Type-safe translation keys: `t('navigation.hmoe')` is a compile error.
// Keys known only at runtime (Refine's built-ins, backend error codes) go through
// `translateDynamic` in ./index.ts.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: TranslationResources };
  }
}
