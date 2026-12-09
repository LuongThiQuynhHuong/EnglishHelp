import { renderRouter, type RenderRouterResult } from 'expo-router/testing-library';

/** Matches the `src` folder in a path, with either separator. */
const SRC_SEGMENT = /[\\/]src[\\/]/;

/**
 * The real route tree, found from the running test file's path as Jest reports it. The working
 * directory is not used: on Windows it can differ from Jest's paths in drive-letter case
 * ("e:" vs "E:"), and Jest would then load the routes with a second copy of React
 * ("Invalid hook call").
 */
function appDir(): string {
  const testPath = expect.getState().testPath ?? '';
  const match = SRC_SEGMENT.exec(testPath);
  if (match === null) {
    throw new Error(`renderApp must be called from a test under src/: ${testPath}`);
  }
  return `${testPath.slice(0, match.index)}/src/app`;
}

/**
 * Renders the whole app (root layout, providers, route guards) at `initialUrl`, with the real
 * routes. Combine with `mockApi` for the backend. React Native Testing Library 14 is async:
 * await every `fireEvent`, or the next test starts inside an unfinished `act()`.
 */
export function renderApp(initialUrl = '/'): Promise<RenderRouterResult> {
  return renderRouter(appDir(), { initialUrl });
}
