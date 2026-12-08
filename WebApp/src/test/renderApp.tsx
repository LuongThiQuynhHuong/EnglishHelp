import { render } from '@testing-library/react';
import { StrictMode, useEffect } from 'react';
import { createMemoryRouter, RouterProvider, useLocation, type Location } from 'react-router';

import { AppShell } from '@/app/AppShell.tsx';

/** The latest router location, for assertions such as "navigated to the detail page". */
export const currentLocation = { pathname: '', search: '' };

function recordLocation(location: Location): void {
  currentLocation.pathname = location.pathname;
  currentLocation.search = location.search;
}

function LocationSpy({ onChange }: { onChange: (location: Location) => void }) {
  const location = useLocation();
  useEffect(() => {
    onChange(location);
  }, [location, onChange]);
  return null;
}

/**
 * Renders the full app (providers, gate, layout, routes) at `path`, in a memory DATA router
 * like the real one in App.tsx (so `useBlocker` works). Mock the API first.
 * The returned `router` can simulate the browser Back button: `router.navigate(-1)`.
 */
export function renderApp(path = '/', { strict = false }: { strict?: boolean } = {}) {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <>
            <AppShell />
            <LocationSpy onChange={recordLocation} />
          </>
        ),
      },
    ],
    { initialEntries: [path] },
  );
  const app = <RouterProvider router={router} />;
  // StrictMode runs every effect twice in development (mount, cleanup, mount), like main.tsx.
  return { ...render(strict ? <StrictMode>{app}</StrictMode> : app), router };
}
