import { Route, Routes } from 'react-router';

import { REVIEW_ROUTES, ROUTES, VOCABULARY_ROUTES } from '@/config/constants.ts';
import { ReviewLayout } from '@/features/review/state/ReviewSessionProvider.tsx';
import { NotFoundPage } from '@/shared/components/NotFoundPage.tsx';

import { AppLayout } from './AppLayout.tsx';
import { lazyPage } from './lazyPage.ts';

// Each page is its own chunk, downloaded when first opened (see lazyPage.ts).
const HomePage = lazyPage(() => import('@/features/home/pages/HomePage.tsx'), 'HomePage');
const VocabularyListPage = lazyPage(
  () => import('@/features/vocabulary/pages/VocabularyListPage.tsx'),
  'VocabularyListPage',
);
const VocabularyCreatePage = lazyPage(
  () => import('@/features/vocabulary/pages/VocabularyCreatePage.tsx'),
  'VocabularyCreatePage',
);
const VocabularyShowPage = lazyPage(
  () => import('@/features/vocabulary/pages/VocabularyShowPage.tsx'),
  'VocabularyShowPage',
);
const VocabularyEditPage = lazyPage(
  () => import('@/features/vocabulary/pages/VocabularyEditPage.tsx'),
  'VocabularyEditPage',
);
const ReviewSetupPage = lazyPage(
  () => import('@/features/review/pages/ReviewSetupPage.tsx'),
  'ReviewSetupPage',
);
const ReviewSessionPage = lazyPage(
  () => import('@/features/review/pages/ReviewSessionPage.tsx'),
  'ReviewSessionPage',
);
const ReviewResultsPage = lazyPage(
  () => import('@/features/review/pages/ReviewResultsPage.tsx'),
  'ReviewResultsPage',
);
const SearchPage = lazyPage(() => import('@/features/search/pages/SearchPage.tsx'), 'SearchPage');
const SettingsPage = lazyPage(
  () => import('@/features/settings/pages/SettingsPage.tsx'),
  'SettingsPage',
);

/**
 * All routes render inside AppLayout (Refine's ThemedLayout: a sider menu on desktop, a drawer
 * on phones, plus the Suspense boundary for lazy pages). Vocabulary paths must match the
 * resource definition in resources.tsx, because Refine uses those to redirect after create/edit.
 *
 * The review layout (session provider) is NOT lazy: it is tiny, and keeping it eager means the
 * session state never sits behind a loading boundary.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path={VOCABULARY_ROUTES.list} element={<VocabularyListPage />} />
        <Route path={VOCABULARY_ROUTES.create} element={<VocabularyCreatePage />} />
        <Route path={VOCABULARY_ROUTES.showPattern} element={<VocabularyShowPage />} />
        <Route path={VOCABULARY_ROUTES.editPattern} element={<VocabularyEditPage />} />
        {/* One session provider for setup, session and results; leaving /review drops it. */}
        <Route path={ROUTES.review} element={<ReviewLayout />}>
          <Route index element={<ReviewSetupPage />} />
          <Route path={REVIEW_ROUTES.session} element={<ReviewSessionPage />} />
          <Route path={REVIEW_ROUTES.results} element={<ReviewResultsPage />} />
        </Route>
        <Route path={ROUTES.search} element={<SearchPage />} />
        <Route path={ROUTES.settings} element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
