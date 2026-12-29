import { InjectionToken } from '@angular/core';
import { type OperatorFunction } from 'rxjs';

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
   * Keeps the application unstable from a value entering `render` until it
   * reports back or is torn down. Values that supersede each other in between
   * share one task: a gap would let Angular delete the server-rendered DOM.
   */
  holdWhile<T, R>(render: OperatorFunction<T, R>): OperatorFunction<T, R>;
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
  holdWhile: (render) => render,
};

/**
 * The implementation the template directives hydrate with. Does nothing by
 * default. The config of the application and the config of the server each
 * provide their own from `@rx-angular/template/hydrate`.
 *
 * @internal
 */
export const INTERNAL_RX_CHUNKED_HYDRATION_TOKEN =
  new InjectionToken<RxChunkedHydration>('rx-chunked-hydration', {
    providedIn: 'root',
    factory: () => () => INTERNAL_RX_NO_HYDRATION,
  });
