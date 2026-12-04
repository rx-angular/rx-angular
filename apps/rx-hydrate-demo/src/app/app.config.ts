import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import {
  provideClientHydration,
  withEventReplay,
} from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { provideChunkedHydration } from '@rx-angular/template/hydrate';
import { routes } from './app.routes';
import { HydrationProbe } from './hydration-probe';

/**
 * Set by the build. The `zone` configurations of the project build the same
 * demo with zone.js, the default ones build it zoneless.
 */
declare const RX_HYDRATE_DEMO_ZONE: boolean;

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideClientHydration(withEventReplay()),
    // Lets `*rxLet`, `*rxIf` and `*rxFor` claim the server-rendered DOM.
    provideChunkedHydration(),
    provideBrowserGlobalErrorListeners(),
    RX_HYDRATE_DEMO_ZONE
      ? provideZoneChangeDetection({ eventCoalescing: true })
      : [],
    provideAppInitializer(() => inject(HydrationProbe).start()),
  ],
};
