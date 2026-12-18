import { Component, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, Routes } from '@angular/router';
import { firstValueFrom, take, toArray } from 'rxjs';
import {
  PreResolver,
  PreResolverRegistry,
} from './pre-resolver-registry.service';

const TOKEN = new InjectionToken<string>('TOKEN');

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
  return {
    router: TestBed.inject(Router),
    registry: TestBed.inject(PreResolverRegistry),
  };
}

function collect(registry: PreResolverRegistry, router: Router, url: string) {
  const found: PreResolver[] = [];
  registry
    .matchingPreResolver(router.parseUrl(url))
    .subscribe((p) => found.push(p));
  return found;
}

describe('PreResolverRegistry', () => {
  afterEach(() => vi.useRealTimers());

  it('registers eager routes on creation', async () => {
    const preResolve = vi.fn();
    const { router, registry } = setup([
      { path: 'event/:id', data: { preResolve } },
    ]);

    const preResolver = await firstValueFrom(
      registry.matchingPreResolver(router.parseUrl('/event/1')),
    );

    expect(preResolver.params).toEqual({ id: '1' });
  });

  function lazyRoutes(preResolve: () => void): Routes {
    return [
      {
        path: 'lazy',
        providers: [{ provide: TOKEN, useValue: 'lazy' }],
        // loadComponent and loadChildren each emit RouteConfigLoadEnd.
        loadComponent: () => Page,
        loadChildren: () =>
          withPages([{ path: '' }, { path: ':id', data: { preResolve } }]),
      },
    ];
  }

  it('registers routes of lazy children once, with their injector', async () => {
    vi.useFakeTimers();
    const { router, registry } = setup(lazyRoutes(vi.fn()));

    await router.navigateByUrl('/lazy');
    await vi.runAllTimersAsync();

    const found = collect(registry, router, '/lazy/1');
    expect(found).toHaveLength(1);
    expect(found[0]?.params).toEqual({ id: '1' });
    expect(found[0]?.injector().get(TOKEN)).toBe('lazy');
  });

  it('cancels a scheduled registration when it is destroyed', async () => {
    vi.useFakeTimers();
    const { router } = setup(lazyRoutes(vi.fn()));

    await router.navigateByUrl('/lazy');
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    TestBed.resetTestingModule();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('registers lazy routes that loaded before it was created', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter(lazyRoutes(vi.fn()))],
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/lazy');

    const found = collect(
      TestBed.inject(PreResolverRegistry),
      router,
      '/lazy/1',
    );
    expect(found).toHaveLength(1);
    expect(found[0]?.injector().get(TOKEN)).toBe('lazy');
  });

  it('creates the injector of a route with providers that the router has not used yet', async () => {
    const { router, registry } = setup([
      {
        path: 'scoped',
        providers: [{ provide: TOKEN, useValue: 'scoped' }],
        data: { preResolve: vi.fn() },
      },
    ]);

    // No navigation and no preload pass ran: the router has not created the route's injector.
    const injector = collect(registry, router, '/scoped')[0]?.injector();
    expect(injector?.get(TOKEN)).toBe('scoped');

    // The router uses the same injector instead of creating a second one.
    await router.navigateByUrl('/scoped');
    expect((router.config[0] as { _injector?: unknown })._injector).toBe(
      injector,
    );
  });

  it('only emits pre-resolvers that match the link', async () => {
    const { router, registry } = setup([
      { path: 'a', data: { preResolve: vi.fn() } },
      { path: 'b', data: { preResolve: vi.fn() } },
    ]);

    const found = await firstValueFrom(
      registry
        .matchingPreResolver(router.parseUrl('/b'))
        .pipe(take(1), toArray()),
    );

    expect(found.map((p) => p.route.path)).toEqual(['b']);
  });
});
