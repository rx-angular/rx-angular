import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';

/** What the directives do without `provideScheduledHydration()`. */
export const noopHydration = () => ({
  hold: () => null,
  holdWhile: <T, R>(render: (values$: Observable<T>) => Observable<R>) =>
    render,
});

/**
 * What the directives get on the pages that show an application without
 * `provideScheduledHydration()`. The server config replaces it, so the server
 * sends the whole page all the same.
 */
export const UNPROVIDED_HYDRATION = new InjectionToken('unprovided-hydration', {
  providedIn: 'root',
  factory: () => noopHydration,
});
