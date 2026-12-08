import { ThemedLayout, ThemedTitle } from '@refinedev/antd';
import { Grid, Skeleton } from 'antd';
import { Suspense } from 'react';
import { Outlet } from 'react-router';

import { colors, dimensions, spacing } from '@/theme/tokens.ts';

/**
 * Phones (below antd's `lg` breakpoint, where Refine turns the sider into a drawer).
 * `undefined` before the first measurement counts as desktop, like Refine's own check.
 */
function useIsPhoneLayout(): boolean {
  const screens = Grid.useBreakpoint();
  return screens.lg === false;
}

/**
 * Header for phones only. Refine pins the drawer (menu) button 64px from the top, expecting a
 * header there; this bar fills that space (otherwise the button would cover page content) and
 * shows the app name, which is otherwise hidden inside the closed drawer. Desktop has no header:
 * the sider carries the menu and the Log out item Refine adds for a signed-in user.
 */
function MobileHeader() {
  const isPhone = useIsPhoneLayout();
  if (!isPhone) return null;
  return (
    <header
      style={{
        height: dimensions.mobileHeaderHeight,
        display: 'flex',
        alignItems: 'center',
        paddingInline: spacing.lg,
        background: colors.white,
        borderBottom: `${String(dimensions.borderWidth)}px solid ${colors.borderSubtle}`,
      }}
    >
      <ThemedTitle collapsed={false} />
    </header>
  );
}

/** Shown inside the layout while a page's code downloads (normally a few milliseconds). */
function PageLoading() {
  return (
    <div style={{ maxWidth: dimensions.contentMaxWidth, marginInline: 'auto' }}>
      <Skeleton active />
    </div>
  );
}

/**
 * The frame around every page: Refine's sider menu (a drawer on phones), the phone header, and
 * a Suspense boundary for lazily loaded pages, placed inside the layout so the menu stays
 * visible while a page loads.
 */
export function AppLayout() {
  const isPhone = useIsPhoneLayout();

  return (
    <ThemedLayout Header={MobileHeader}>
      {/* On phones the drawer button floats at the top-left of the content: start below it. */}
      <div style={{ paddingTop: isPhone ? dimensions.controlHeight + spacing.xs : 0 }}>
        <Suspense fallback={<PageLoading />}>
          <Outlet />
        </Suspense>
      </div>
    </ThemedLayout>
  );
}
