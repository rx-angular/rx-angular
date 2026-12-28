import { DOCUMENT, isPlatformServer, Location } from '@angular/common';
import {
  computed,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
  NgZone,
  PLATFORM_ID,
  runInInjectionContext,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Route, Router } from '@angular/router';
import { EMPTY, switchMap, tap } from 'rxjs';
import { canSpeculate, SPECULATIVE_LINK_CONFIG } from './config';
import {
  PreResolver,
  PreResolverRegistry,
} from './pre-resolver-registry.service';
import { schedule } from './schedule';
import { SpeculativeLinkObserver } from './speculative-link-observer.service';

/** Absolute URL: starts with a scheme (`https:`, `mailto:`) or is protocol-relative (`//host`). */
const ABSOLUTE_URL = /^([a-z][a-z\d+\-.]*:|\/\/)/i;

/**
 *
 * Inspired by the [Speculation Rules API]{@link https://developer.mozilla.org/en-US/docs/Web/API/Speculation_Rules_API}
 *
 * @whatItDoes When the link is observed in the viewport it will preload its route and execute its preResolvers.
 *
 */
@Directive({
  selector: '[speculativeLink]',
})
export class SpeculativeLink {
  readonly ref = input.required<string>({ alias: 'speculativeLink' });

  readonly #router = inject(Router);
  readonly #location = inject(Location);
  readonly #ngZone = inject(NgZone);
  readonly #document = inject(DOCUMENT);
  readonly #platformId = inject(PLATFORM_ID);
  readonly #config = inject(SPECULATIVE_LINK_CONFIG);
  public readonly element: HTMLElement = inject(ElementRef).nativeElement;

  readonly #observer = inject(SpeculativeLinkObserver);
  readonly #preResolverRegistry = inject(PreResolverRegistry);

  /** Pre-resolvers that match the current URL. */
  readonly #preResolvers = new Map<Route, PreResolver>();
  /** Routes whose `preResolve` already ran for the current URL: it runs once per link and URL. */
  readonly #resolved = new Set<Route>();
  /** Scheduled `preResolve` calls that have not run yet, with their cancel function. */
  readonly #pending = new Map<Route, () => void>();
  #inViewport = false;

  readonly urlTree = computed(() => {
    if (isPlatformServer(this.#platformId)) {
      return null;
    }
    const href = this.ref();
    if (!href) {
      return null;
    }
    if (!ABSOLUTE_URL.test(href)) {
      return this.#router.parseUrl(href);
    }
    let url: URL;
    try {
      url = new URL(href, this.#document.baseURI);
    } catch {
      return null;
    }
    // The protocol check covers documents with an opaque origin (`file:`, sandboxed
    // iframes): there the origin of a `mailto:` or `tel:` link is "null" as well.
    if (
      (url.protocol !== 'http:' && url.protocol !== 'https:') ||
      url.origin !== this.#document.location.origin
    ) {
      return null;
    }
    // `SpyLocation.normalize` from @angular/common/testing returns null.
    const path = this.#location.normalize(url.pathname) ?? url.pathname;
    return this.#router.parseUrl(path + url.search + url.hash);
  });

  constructor() {
    toObservable(this.urlTree)
      .pipe(
        tap((tree) => {
          this.#reset();
          if (tree) {
            this.#observer.register(this);
          } else {
            this.#observer.unregister(this);
          }
        }),
        switchMap((tree) =>
          tree ? this.#preResolverRegistry.matchingPreResolver(tree) : EMPTY,
        ),
        takeUntilDestroyed(),
      )
      .subscribe((preResolver) => {
        this.#preResolvers.set(preResolver.route, preResolver);
        this.#preResolve(preResolver);
      });

    inject(DestroyRef).onDestroy(() => {
      this.#observer.unregister(this);
      this.#cancelPending();
    });
  }

  onEnterViewport(): void {
    this.#inViewport = true;
    this.#preResolvers.forEach((preResolver) => this.#preResolve(preResolver));
  }

  onExitViewport(): void {
    this.#inViewport = false;
    if (this.#config.cancelOnViewportExit) {
      this.#cancelPending();
    }
  }

  #preResolve(preResolver: PreResolver): void {
    const { route } = preResolver;
    // Pre-resolvers can arrive while the link is off-screen: they wait for onEnterViewport.
    if (!this.#inViewport || this.#resolved.has(route)) {
      return;
    }
    if (this.#pending.has(route)) {
      return;
    }
    this.#pending.set(
      route,
      schedule(() => {
        this.#pending.delete(route);
        if (!canSpeculate(this.#config, route)) {
          return;
        }
        this.#resolved.add(route);
        runInInjectionContext(preResolver.injector(), () => {
          this.#ngZone.run(() => {
            route.data.preResolve({
              data: route.data,
              params: preResolver.params,
            });
          });
        });
      }),
    );
  }

  #cancelPending(): void {
    this.#pending.forEach((cancel) => cancel());
    this.#pending.clear();
  }

  #reset(): void {
    this.#cancelPending();
    this.#preResolvers.clear();
    this.#resolved.clear();
  }
}
