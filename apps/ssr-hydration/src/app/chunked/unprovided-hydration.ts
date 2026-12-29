import { InjectionToken } from '@angular/core';
import {
  INTERNAL_RX_NO_HYDRATION,
  type RxChunkedHydration,
} from '@rx-angular/cdk/ssr';

/**
 * What the directives get on the pages that show an application without
 * `provideChunkedHydration()`. The server config replaces it, so the server
 * sends the whole page all the same.
 */
export const UNPROVIDED_HYDRATION = new InjectionToken<RxChunkedHydration>(
  'unprovided-hydration',
  { providedIn: 'root', factory: () => () => INTERNAL_RX_NO_HYDRATION },
);
