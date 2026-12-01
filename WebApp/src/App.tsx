import { BrowserRouter } from 'react-router';

import { AppShell } from '@/app/AppShell.tsx';

/** Root component: browser routing around the provider tree. */
export function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
