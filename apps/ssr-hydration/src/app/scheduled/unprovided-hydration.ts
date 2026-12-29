import { InjectionToken } from '@angular/core';
import { INTERNAL_RX_NOOP_SCHEDULED_HYDRATION } from '@rx-angular/cdk/ssr';

/**
 * What the directives get on the pages that show an application without
 * `provideScheduledHydration()`. The server config replaces it, so the server
 * sends the whole page all the same.
 */
export const UNPROVIDED_HYDRATION = new InjectionToken('unprovided-hydration', {
  providedIn: 'root',
  factory: () => () => INTERNAL_RX_NOOP_SCHEDULED_HYDRATION,
});
