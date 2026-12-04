import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';

/**
 * Turns the values of a directive into the notifications of its render passes.
 *
 * @internal
 */
export type RxRender<T, R> = (values$: Observable<T>) => Observable<R>;

/**
 * What a directive gets when its template is rendered on the server, or has
 * server-rendered DOM to claim in the browser.
 *
 * @internal
 */
export interface RxHydrationBoundary {
  /**
   * Keeps the application unstable until the returned function is called.
   *
   * Returns `null` once Angular has discarded the server-rendered DOM that
   * was not claimed.
   */
  hold(): VoidFunction | null;

  /**
   * Keeps the application unstable from a value entering `render` until the
   * render pass it causes has reported back, was superseded or was torn down.
   */
  holdWhileRendering<T, R>(render: RxRender<T, R>): RxRender<T, R>;
}

/**
 * Has to be called while the directive is created. Returns `null` in the
 * browser when the view behind `anchor` has no server-rendered DOM to claim.
 *
 * @internal
 */
export type RxChunkedHydration = (anchor: Node) => RxHydrationBoundary | null;

/**
 * The seam the template directives use to take part in hydration. It is
 * `null` unless `provideChunkedHydration()` is used, which keeps everything
 * behind it out of the bundle of an application that does not hydrate.
 *
 * @internal
 */
export const INTERNAL_RX_CHUNKED_HYDRATION_TOKEN =
  new InjectionToken<RxChunkedHydration | null>('rx-chunked-hydration', {
    providedIn: 'root',
    factory: () => null,
  });
