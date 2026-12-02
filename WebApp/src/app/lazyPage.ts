import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

/**
 * `React.lazy` for our named page exports (`export function HomePage`), so every route is its
 * own chunk and the first load only downloads the page that is opened.
 *
 * `load` must be an inline `() => import('…')`: that literal import is what tells the bundler
 * where to split.
 */
export function lazyPage<Name extends string>(
  load: () => Promise<Record<Name, ComponentType>>,
  name: Name,
): LazyExoticComponent<ComponentType> {
  return lazy(async () => ({ default: (await load())[name] }));
}
