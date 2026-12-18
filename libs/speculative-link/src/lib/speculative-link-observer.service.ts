import { isPlatformBrowser } from '@angular/common';
import {
  DestroyRef,
  inject,
  Injectable,
  NgZone,
  PLATFORM_ID,
} from '@angular/core';
import { RouterPreloader } from '@angular/router';
import { schedule } from './schedule';
import type { SpeculativeLink } from './speculative-link.directive';
import { SpeculativeLinkRegistry } from './speculative-link-registry.service';

@Injectable({ providedIn: 'root' })
export class SpeculativeLinkObserver {
  readonly #ngZone = inject(NgZone);
  readonly #platformId = inject(PLATFORM_ID);
  readonly #linkRegistry = inject(SpeculativeLinkRegistry);
  readonly #loader = inject(RouterPreloader);

  readonly observer = this.#createObserver();
  #cancelPreload: (() => void) | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.observer?.disconnect();
      this.#cancelPreload?.();
    });
  }

  register(el: SpeculativeLink): void {
    if (!this.observer) {
      return;
    }

    if (!this.#linkRegistry.registeredElements.has(el.element)) {
      this.#linkRegistry.registeredElements.set(el.element, el);

      this.#ngZone.runOutsideAngular(() => {
        this.observer?.observe(el.element);
      });
    } else if (this.#linkRegistry.intersectingElements.has(el)) {
      // Already visible, but its URL changed.
      this.#enter(el);
    }
  }

  unregister(el: SpeculativeLink): void {
    this.observer?.unobserve(el.element);
    this.#linkRegistry.registeredElements.delete(el.element);

    if (this.#linkRegistry.intersectingElements.delete(el)) {
      el.onExitViewport();
    }
  }

  #enter(el: SpeculativeLink): void {
    el.onEnterViewport();
    this.#schedulePreload();
  }

  /**
   * One preload pass for all links that entered the viewport since the last
   * one: a pass walks every route and checks it against every visible link.
   */
  #schedulePreload(): void {
    this.#cancelPreload ??= schedule(() => {
      this.#cancelPreload = null;
      if (this.#linkRegistry.intersectingElements.size > 0) {
        this.#loader.preload().subscribe();
      }
    });
  }

  #createObserver(): IntersectionObserver | null {
    if (
      !isPlatformBrowser(this.#platformId) ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return null;
    }

    // zone.js binds the callback to the zone the observer is created in.
    return this.#ngZone.runOutsideAngular(
      () =>
        new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              const target = this.#linkRegistry.registeredElements.get(
                entry.target,
              );

              if (!target) {
                return;
              }

              if (entry.isIntersecting) {
                if (!this.#linkRegistry.intersectingElements.has(target)) {
                  this.#linkRegistry.intersectingElements.add(target);
                  this.#enter(target);
                }
              } else if (
                this.#linkRegistry.intersectingElements.delete(target)
              ) {
                target.onExitViewport();
              }
            });
          },
          {
            threshold: 0.1,
          },
        ),
    );
  }
}
