import { createBrowserRouter, RouterProvider } from 'react-router';

import { AppShell } from '@/app/AppShell.tsx';

/**
 * Root component: a data router whose single catch-all route renders the provider tree; the
 * actual pages are declared in AppRoutes with <Routes>.
 *
 * Why a data router instead of <BrowserRouter>: `useBlocker` (asking before leaving an
 * unsubmitted review, including via the browser Back button) only works in a data router.
 * Everything else is unchanged, and Refine's router bindings work the same way.
 */
const router = createBrowserRouter([{ path: '*', element: <AppShell /> }]);

export function App() {
  return <RouterProvider router={router} />;
}
