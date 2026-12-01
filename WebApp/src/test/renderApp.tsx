import { render } from '@testing-library/react';
import { useEffect } from 'react';
import { MemoryRouter, useLocation, type Location } from 'react-router';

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

/** Renders the full app (providers, gate, layout, routes) at `path`. Mock the API first. */
export function renderApp(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppShell />
      <LocationSpy onChange={recordLocation} />
    </MemoryRouter>,
  );
}
