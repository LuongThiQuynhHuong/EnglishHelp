import { Authenticated } from '@refinedev/core';
import { Spin } from 'antd';
import { Navigate, Outlet, Route, Routes } from 'react-router';

import { AUTH_ROUTES, REVIEW_ROUTES, ROUTES, VOCABULARY_ROUTES } from '@/config/constants.ts';
import { LoginPage } from '@/features/auth/pages/LoginPage.tsx';
import { RegisterPage } from '@/features/auth/pages/RegisterPage.tsx';
import { ReviewLayout } from '@/features/review/state/ReviewSessionProvider.tsx';
import { NotFoundPage } from '@/shared/components/NotFoundPage.tsx';

import { AppLayout } from './AppLayout.tsx';
import { lazyPage } from './lazyPage.ts';
import { SettingsLanguageSync } from './SettingsLanguageSync.tsx';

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

/** Shown while the first GET /auth/me decides which side of the sign-in wall the visitor is on. */
function CheckingSession() {
  return <Spin fullscreen size="large" />;
}

/**
 * Signed-in area: everything below is behind `<Authenticated>`; a visitor without a session is
 * sent to the login page, and remembered (`?to=`) so sign-in returns to the page they wanted.
 * The language sync lives here because /settings needs a session.
 */
function SignedInArea() {
  return (
    <Authenticated key="signed-in" redirectOnFail={AUTH_ROUTES.login} loading={<CheckingSession />}>
      <SettingsLanguageSync />
      <AppLayout />
    </Authenticated>
  );
}

/** Login and register: a visitor who already has a session goes straight to Home instead. */
function SignedOutArea() {
  return (
    <Authenticated key="signed-out" loading={<CheckingSession />} fallback={<Outlet />}>
      <Navigate to={ROUTES.home} replace />
    </Authenticated>
  );
}

/**
 * All signed-in routes render inside AppLayout (Refine's ThemedLayout: a sider menu on desktop, a drawer
 * on phones, plus the Suspense boundary for lazy pages). Vocabulary paths must match the
 * resource definition in resources.tsx, because Refine uses those to redirect after create/edit.
 *
 * The review layout (session provider) is NOT lazy: it is tiny, and keeping it eager means the
 * session state never sits behind a loading boundary.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<SignedOutArea />}>
        <Route path={AUTH_ROUTES.login} element={<LoginPage />} />
        <Route path={AUTH_ROUTES.register} element={<RegisterPage />} />
      </Route>
      <Route element={<SignedInArea />}>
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
