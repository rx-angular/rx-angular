import { isPlatformBrowser, isPlatformServer } from '@angular/common';
import {
  APP_ID,
  DOCUMENT,
  inject,
  InjectionToken,
  PLATFORM_ID,
} from '@angular/core';

/**
 * An injection token that provides information about the current platform.
 *
 * It provides the following information:
 * - `isServer`: Whether the current platform is the server.
 * - `isBrowser`: Whether the current platform is the browser.
 * - `isServerRendered`: Whether the current platform is the browser and the application was server-side rendered.
 *
 * It is provided in `root`: the state the server transfers is found by the
 * `APP_ID` of the application.
 */
export const PLATFORM = new InjectionToken<{
  isServer: boolean;
  isBrowser: boolean;
  isServerRendered: boolean;
}>('PLATFORM', {
  providedIn: 'root',
  factory: () => {
    const platformId = inject(PLATFORM_ID);
    const document = inject(DOCUMENT);
    const appId = inject(APP_ID);

    const isServer = isPlatformServer(platformId);
    const isBrowser = isPlatformBrowser(platformId);
    // Angular names the script after the application: `ng-state` by default.
    const isServerRendered =
      isBrowser && !!document.getElementById(`${appId}-state`);

    return { isServer, isBrowser, isServerRendered };
  },
});
