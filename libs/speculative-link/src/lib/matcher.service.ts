import { inject, Injectable } from '@angular/core';
import {
  Params,
  PRIMARY_OUTLET,
  Route,
  Router,
  UrlSegmentGroup,
  UrlTree,
} from '@angular/router';
import { findPathDetails, PATTERN_ALIAS } from './util';

/** Returns the route params if the link navigates to (or through) the route, else `null`. */
export type RouteMatcher = (link: UrlTree) => Params | null;

@Injectable({ providedIn: 'root' })
export class MatcherService {
  readonly #router = inject(Router);

  readonly #matchers = new WeakMap<Route, RouteMatcher>();

  /**
   * Builds the matcher once per route: finding the route's path walks the whole config.
   * The path of a route object never changes: `Router.resetConfig` copies every route.
   */
  matcher(route: Route): RouteMatcher {
    let matcher = this.#matchers.get(route);
    if (!matcher) {
      const { url, matcherRoutes } = findPathDetails(
        this.#router.config,
        route,
      );
      const routeTree = this.#router.parseUrl(url);
      matcher = (link) => matchRoute(routeTree, matcherRoutes, route, link);
      this.#matchers.set(route, matcher);
    }
    return matcher;
  }
}

type MatchContext = {
  params: Params;
  matchers: Route[];
  nextMatcher: number;
  allowPrefix: boolean;
};

/**
 * Matches a link against the path of a route, as built by `findPathDetails`.
 *
 * - `:param` segments of the route match any link segment and are returned as params.
 * - `__MatcherPlaceholder__` segments run the route's custom `UrlMatcher` on the rest of the link's group.
 * - Link segments are never treated as patterns.
 * - Every outlet in the route must exist in the link. Extra outlets in the link are ignored.
 * - A link that is longer than the route only matches if the route can have child routes, see `canMatchPrefix`.
 */
export function matchRoute(
  routeTree: UrlTree,
  matchers: Route[],
  route: Route,
  link: UrlTree,
): Params | null {
  const ctx: MatchContext = {
    params: {},
    matchers,
    nextMatcher: 0,
    allowPrefix: canMatchPrefix(route),
  };
  return matchGroup(link.root, 0, routeTree.root, ctx) ? ctx.params : null;
}

/**
 * A route with child routes is part of the navigation to a longer URL: `products`
 * with `children: [{ path: ':id' }]` activates for `/products/42`.
 * A leaf route, or one with `pathMatch: 'full'`, only matches its own URL.
 * Without this rule a `path: ''` home route would match every link.
 */
function canMatchPrefix(route: Route): boolean {
  return route.pathMatch !== 'full' && !!(route.children || route.loadChildren);
}

function matchGroup(
  link: UrlSegmentGroup,
  index: number,
  route: UrlSegmentGroup,
  ctx: MatchContext,
): boolean {
  for (const { path: pattern } of route.segments) {
    // The link's group has no segments left: continue in its primary child.
    while (index >= link.segments.length) {
      const next = link.children[PRIMARY_OUTLET];
      // The link has no segments left. A custom matcher can still match that.
      if (!next) break;
      link = next;
      index = 0;
    }

    if (pattern === PATTERN_ALIAS) {
      const matcherRoute = ctx.matchers[ctx.nextMatcher++];
      const result = matcherRoute?.matcher?.(
        link.segments.slice(index),
        link,
        matcherRoute,
      );
      if (!result) return false;
      for (const [key, segment] of Object.entries(result.posParams ?? {})) {
        ctx.params[key] = segment.path;
      }
      index += result.consumed.length;
      continue;
    }

    const segment = link.segments[index++]?.path;
    if (segment === undefined) return false;
    if (pattern.startsWith(':')) {
      ctx.params[pattern.slice(1)] = segment;
    } else if (pattern !== segment) {
      return false;
    }
  }

  const rest = link.segments.length - index;

  if (!route.hasChildren()) {
    return (rest === 0 && !link.hasChildren()) || ctx.allowPrefix;
  }

  if (rest > 0) {
    // The rest of the link's segments sit in this group, so the route can only continue in its primary outlet.
    const child = route.children[PRIMARY_OUTLET];
    return (
      !!child &&
      route.numberOfChildren === 1 &&
      matchGroup(link, index, child, ctx)
    );
  }

  return Object.entries(route.children).every(([outlet, child]) => {
    const linkChild = link.children[outlet];
    return !!linkChild && matchGroup(linkChild, 0, child, ctx);
  });
}
