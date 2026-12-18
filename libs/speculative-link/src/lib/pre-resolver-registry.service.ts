import {
  createEnvironmentInjector,
  DestroyRef,
  EnvironmentInjector,
  inject,
  Injectable,
  Injector,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  Data,
  Params,
  Route,
  RouteConfigLoadEnd,
  Router,
  Routes,
  UrlTree,
} from '@angular/router';
import { filter, map, Observable, ReplaySubject } from 'rxjs';
import { MatcherService, RouteMatcher } from './matcher.service';
import { schedule } from './schedule';
import { InternalRoute } from './util';

/** Runs when a link to the route enters the viewport, in the route's injection context. */
export type PreResolveFn = (route: {
  data: Readonly<Data>;
  params: Params;
}) => void;

export type RouteWithPreResolver = Route & {
  data: Data & { preResolve: PreResolveFn };
};

export type PreResolver = {
  route: RouteWithPreResolver;
  params: Params;
  injector: () => Injector;
};

type RegisteredRoute = {
  route: RouteWithPreResolver;
  injector: () => Injector;
  match: RouteMatcher;
};

@Injectable({ providedIn: 'root' })
export class PreResolverRegistry {
  readonly #matcher = inject(MatcherService);

  readonly #registered$ = new ReplaySubject<RegisteredRoute>();
  readonly #registered = new WeakSet<Route>();
  /** Lazy, because the router creates route injectors on first use. */
  readonly #parentInjectors = new WeakMap<Route, () => EnvironmentInjector>();

  constructor() {
    const router = inject(Router);
    const root = inject(EnvironmentInjector);
    const pending = new Set<() => void>();
    inject(DestroyRef).onDestroy(() => pending.forEach((cancel) => cancel()));

    // Routes that are eager or were loaded before this service was created.
    this.#register(router.config, () => root);

    router.events
      .pipe(
        filter(
          (event): event is RouteConfigLoadEnd =>
            event instanceof RouteConfigLoadEnd,
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ route }) => {
        // The router sets `_loadedRoutes` and `_loadedInjector` only after it emits RouteConfigLoadEnd.
        const cancel = schedule(() => {
          pending.delete(cancel);
          this.#register(
            [route],
            this.#parentInjectors.get(route) ?? (() => root),
          );
        });
        pending.add(cancel);
      });
  }

  matchingPreResolver(tree: UrlTree): Observable<PreResolver> {
    return this.#registered$.pipe(
      map(({ route, injector, match }) => ({
        route,
        injector,
        params: match(tree),
      })),
      filter((preResolver): preResolver is PreResolver => {
        return preResolver.params !== null;
      }),
    );
  }

  /** Same injector rules as the router's `RouterPreloader.processRoutes`. */
  #register(routes: Routes, parentInjector: () => EnvironmentInjector): void {
    for (const route of routes as InternalRoute[]) {
      this.#parentInjectors.set(route, parentInjector);
      const injector = () => {
        // The router creates the injector for a route's `providers` when it first matches
        // or preloads the route. A preResolve can run before that: create it the same way,
        // the router then uses this one.
        if (route.providers && !route._injector) {
          route._injector = createEnvironmentInjector(
            route.providers,
            parentInjector(),
            `Route: ${route.path}`,
          );
        }
        return route._injector ?? parentInjector();
      };
      const children = route.children ?? route._loadedRoutes;

      if (hasPreResolver(route) && !this.#registered.has(route)) {
        this.#registered.add(route);
        this.#registered$.next({
          route,
          injector,
          match: this.#matcher.matcher(route),
        });
      }

      if (children?.length) {
        this.#register(children, () => route._loadedInjector ?? injector());
      }
    }
  }
}

function hasPreResolver(route: Route): route is RouteWithPreResolver {
  return typeof route.data?.['preResolve'] === 'function';
}
