import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  provideRouter,
  Route,
  Router,
  Routes,
  UrlMatcher,
  UrlSegment,
} from '@angular/router';
import { MatcherService } from './matcher.service';

@Component({ template: '' })
class Page {}

/** The router requires a component on leaf routes. Mutates, because tests compare route identity. */
function withPages(routes: Routes): Routes {
  for (const route of routes) {
    if (route.children) withPages(route.children);
    else if (!route.loadChildren && !route.loadComponent && !route.redirectTo)
      route.component ??= Page;
  }
  return routes;
}

function setup(routes: Routes) {
  TestBed.configureTestingModule({
    providers: [provideRouter(withPages(routes))],
  });
  const router = TestBed.inject(Router);
  const matcher = TestBed.inject(MatcherService);
  return (route: Route, link: string) =>
    matcher.matcher(find(router.config, route) ?? route)(router.parseUrl(link));
}

/** The router copies routes with children, so look up its copy. */
function find(routes: Routes, route: Route): Route | undefined {
  for (const r of routes as (Route & { _loadedRoutes?: Routes })[]) {
    if (
      r.path === route.path &&
      r.outlet === route.outlet &&
      r.matcher === route.matcher
    ) {
      return r;
    }
    const found = find(r.children ?? r._loadedRoutes ?? [], route);
    if (found) return found;
  }
  return undefined;
}

describe('MatcherService', () => {
  it('matches static routes exactly', () => {
    const about: Route = { path: 'about' };
    const match = setup([about]);

    expect(match(about, '/about')).toEqual({});
    expect(match(about, '/about/team')).toBeNull();
    expect(match(about, '/other')).toBeNull();
  });

  it('returns params', () => {
    const event: Route = { path: 'event/:id' };
    const match = setup([event]);

    expect(match(event, '/event/42')).toEqual({ id: '42' });
    expect(match(event, '/event/42?tab=info#top')).toEqual({ id: '42' });
  });

  it('does not match an empty-path leaf route against every link', () => {
    const home: Route = { path: '' };
    const match = setup([home, { path: 'products' }]);

    expect(match(home, '/')).toEqual({});
    expect(match(home, '/products')).toBeNull();
  });

  it('matches routes with children against longer links', () => {
    const layout: Route = { path: '', children: [{ path: 'a' }] };
    const products: Route = { path: 'products', children: [{ path: ':id' }] };
    const full: Route = {
      path: 'full',
      pathMatch: 'full',
      children: [{ path: ':id' }],
    };
    const match = setup([layout, products, full]);

    expect(match(layout, '/a')).toEqual({});
    expect(match(products, '/products/42')).toEqual({});
    expect(match(full, '/full/42')).toBeNull();
  });

  it('does not match a sibling leaf route against longer links', () => {
    const products: Route = { path: 'products' };
    const match = setup([products, { path: 'products/:id' }]);

    expect(match(products, '/products/42')).toBeNull();
  });

  it('keeps params of parent and child routes', () => {
    const post: Route = { path: 'posts/:postId' };
    const match = setup([{ path: 'users/:userId', children: [post] }]);

    expect(match(post, '/users/1/posts/2')).toEqual({
      userId: '1',
      postId: '2',
    });
  });

  it('keeps every segment of routes nested in loaded children', () => {
    const detail: Route = { path: ':id' };
    const products: Route = { path: 'products', children: [detail] };
    const shop = {
      path: 'shop',
      loadChildren: () => [products],
      _loadedRoutes: [products],
    } as Route;
    const match = setup([shop]);

    expect(match(detail, '/shop/products/7')).toEqual({ id: '7' });
    expect(match(detail, '/shop/7')).toBeNull();
  });

  it('treats link segments as plain text', () => {
    const about: Route = { path: 'about' };
    const match = setup([about]);

    expect(match(about, '/:about')).toBeNull();
  });

  it('requires the named outlets of the route', () => {
    const chat: Route = { path: 'chat', outlet: 'aux' };
    const match = setup([{ path: 'home' }, chat]);

    expect(match(chat, '/home(aux:chat)')).toEqual({});
    expect(match(chat, '/home')).toBeNull();
  });

  it('builds the matcher of a route once', () => {
    setup([{ path: 'about' }]);
    const [route] = TestBed.inject(Router).config;
    const service = TestBed.inject(MatcherService);

    expect(service.matcher(route)).toBe(service.matcher(route));
  });

  it('runs custom matchers that match no segments', () => {
    const optional: UrlMatcher = (segments) =>
      segments.length === 0 ? { consumed: [] } : null;
    const route: Route = { matcher: optional };
    const match = setup([{ path: 'docs', children: [route] }]);

    expect(match(route, '/docs')).toEqual({});
    expect(match(route, '/docs/a')).toBeNull();
  });

  it('does not match a param against a missing segment', () => {
    const event: Route = { path: 'event/:id' };
    const match = setup([event]);

    expect(match(event, '/event')).toBeNull();
  });

  it('runs custom matchers on the rest of the link', () => {
    const files: UrlMatcher = (segments) =>
      segments.length >= 2 && segments[0]?.path === 'files'
        ? {
            consumed: segments,
            posParams: {
              path: new UrlSegment(
                segments
                  .slice(1)
                  .map((s) => s.path)
                  .join('/'),
                {},
              ),
            },
          }
        : null;
    const route: Route = { matcher: files };
    const match = setup([{ path: 'docs', children: [route] }]);

    expect(match(route, '/docs/files/a/b')).toEqual({ path: 'a/b' });
    expect(match(route, '/docs/other/a')).toBeNull();
  });
});
