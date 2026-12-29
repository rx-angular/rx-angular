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
   *
   * The returned operator is for a single subscription.
   */
  holdWhile<T, R>(render: OperatorFunction<T, R>): OperatorFunction<T, R>;
}

/** @internal */
export const INTERNAL_RX_NOOP_SCHEDULED_HYDRATION: RxHydrationBoundary = {
  hold: () => null,
  holdWhile: (render) => render,
};

/**
 * The implementation the template directives hydrate with. Does nothing by
 * default, `@rx-angular/template/hydrate` provides the one that hydrates.
 *
 * Has to be called while the directive is created: it injects the element the
 * directive sits on.
 *
 * @internal
 */
export const INTERNAL_RX_SCHEDULED_HYDRATION_TOKEN = new InjectionToken<
  () => RxHydrationBoundary
>('rx-scheduled-hydration', {
  providedIn: 'root',
  factory: () => () => INTERNAL_RX_NOOP_SCHEDULED_HYDRATION,
});
