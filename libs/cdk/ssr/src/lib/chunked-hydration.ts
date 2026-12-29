import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';

/**
 * Turns the values of a directive into the notifications of its render passes.
 *
 * @internal
 */
export type RxRender<T, R> = (values$: Observable<T>) => Observable<R>;

/**
 * How a directive takes part in the hydration of its template.
 *
 * @internal
 */
export interface RxHydrationBoundary {
  /**
   * Keeps the application unstable until the returned function is called.
   *
   * Returns `null` when there is no server-rendered DOM to keep alive.
   */
  hold(): VoidFunction | null;

  /**
   * Keeps the application unstable from a value entering `render` until the
   * render pass it causes has reported back, was superseded or was torn down.
   */
  holdWhileRendering<T, R>(render: RxRender<T, R>): RxRender<T, R>;
}

/**
 * Has to be called while the directive is created: it injects the element the
 * directive sits on.
 *
 * @internal
 */
export type RxChunkedHydration = () => RxHydrationBoundary;

/**
 * For a template that has nothing to do with hydration.
 *
 * @internal
 */
export const INTERNAL_RX_NO_HYDRATION: RxHydrationBoundary = {
  hold: () => null,
  holdWhileRendering: (render) => render,
};

/**
 * The seam the template directives use to take part in hydration. It does
 * nothing unless `provideChunkedHydration()` is used, which keeps everything
 * behind it out of the bundle of an application that does not hydrate.
 *
 * @internal
 */
export const INTERNAL_RX_CHUNKED_HYDRATION_TOKEN =
  new InjectionToken<RxChunkedHydration>('rx-chunked-hydration', {
    providedIn: 'root',
    factory: () => () => INTERNAL_RX_NO_HYDRATION,
  });
