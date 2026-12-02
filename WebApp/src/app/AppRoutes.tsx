import { ThemedLayout } from '@refinedev/antd';
import { Outlet, Route, Routes } from 'react-router';

import { REVIEW_ROUTES, ROUTES, VOCABULARY_ROUTES } from '@/config/constants.ts';
import { HomePage } from '@/features/home/pages/HomePage.tsx';
import { ReviewResultsPage } from '@/features/review/pages/ReviewResultsPage.tsx';
import { ReviewSessionPage } from '@/features/review/pages/ReviewSessionPage.tsx';
import { ReviewSetupPage } from '@/features/review/pages/ReviewSetupPage.tsx';
import { ReviewLayout } from '@/features/review/state/ReviewSessionProvider.tsx';
import { SearchPage } from '@/features/search/pages/SearchPage.tsx';
import { SettingsPage } from '@/features/settings/pages/SettingsPage.tsx';
import { VocabularyCreatePage } from '@/features/vocabulary/pages/VocabularyCreatePage.tsx';
import { VocabularyEditPage } from '@/features/vocabulary/pages/VocabularyEditPage.tsx';
import { VocabularyListPage } from '@/features/vocabulary/pages/VocabularyListPage.tsx';
import { VocabularyShowPage } from '@/features/vocabulary/pages/VocabularyShowPage.tsx';
import { NotFoundPage } from '@/shared/components/NotFoundPage.tsx';

/**
 * All routes render inside Refine's ThemedLayout: a sider menu on desktop that collapses into a
 * drawer on small screens. Vocabulary paths must match the resource definition in resources.tsx,
 * because Refine uses those to redirect after create/edit.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route
        element={
          <ThemedLayout>
            <Outlet />
          </ThemedLayout>
        }
      >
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
