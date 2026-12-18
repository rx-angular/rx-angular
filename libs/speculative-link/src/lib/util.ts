import { EnvironmentInjector } from '@angular/core';
import { PRIMARY_OUTLET, Route, Routes } from '@angular/router';

export const PATTERN_ALIAS = '__MatcherPlaceholder__';

/** Fields the router sets on a route at runtime. They are not part of the public `Route` type. */
export type InternalRoute = Route & {
  _injector?: EnvironmentInjector;
  _loadedInjector?: EnvironmentInjector;
  _loadedRoutes?: Routes;
};

export type PathDetails = { url: string; matcherRoutes: Routes };

// Based on ngx-quicklink
export const findPathDetails = (config: Routes, route: Route): PathDetails => {
  const queue: InternalRoute[] = config.slice();
  const parent = new Map<Route, Route>();
  const visited = new Set<Route>();
  while (queue.length) {
    const el = queue.shift();
    if (!el) continue;
    visited.add(el);
    if (el === route) break;

    for (const child of el.children ?? el._loadedRoutes ?? []) {
      if (visited.has(child)) continue;
      parent.set(child, el);
      queue.push(child);
    }
  }
  let path = '';
  let current: Route | undefined = route;
  const matcherRoutes: Routes = [];

  while (current) {
    const currentPath = current.matcher ? PATTERN_ALIAS : current.path;
    if (current.matcher) {
      matcherRoutes.unshift(current);
    }
    if (isPrimaryRoute(current)) {
      path = `/${currentPath}${path}`;
    } else {
      path = `/(${current.outlet}:${currentPath}${path})`;
    }
    current = parent.get(current);
  }
  /**
   * Remove duplicate slashes
   *  - If route contains multiple /  it will transform them only
   *    example url -> ///section///sub-section/// = /section/sub-section/
   */
  const url = path.replace(/\/+/g, '/');
  return { url, matcherRoutes };
};

function isPrimaryRoute(route: Route) {
  return route.outlet === PRIMARY_OUTLET || !route.outlet;
}
