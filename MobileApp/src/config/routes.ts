/**
 * Screen paths for Expo Router. Every navigation call uses these instead of writing a path.
 * Route groups such as `(tabs)` do not appear in URLs, so `/` is the Home tab.
 * File layout: src/app (MobileApp/AI/Rules/architecture.md).
 */
export const ROUTES = {
  home: '/',
  vocabulary: '/vocabulary',
  vocabularyCreate: '/vocabulary/create',
  search: '/search',
  review: '/review',
  reviewSession: '/review-session',
  reviewResults: '/review-results',
  settings: '/settings',
  login: '/login',
  register: '/register',
} as const;

/** Dynamic routes: the pattern (file name) and a builder for typed navigation. */
export const VOCABULARY_ROUTES = {
  detail: (id: string) => ({ pathname: '/vocabulary/[id]', params: { id } }) as const,
  edit: (id: string) => ({ pathname: '/vocabulary/[id]/edit', params: { id } }) as const,
} as const;
