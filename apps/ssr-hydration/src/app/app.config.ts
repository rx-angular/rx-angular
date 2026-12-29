import {
  ApplicationConfig,
  inject,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import {
  provideClientHydration,
  withEventReplay,
} from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import {
  provideRxRenderStrategies,
  RX_CONCURRENT_STRATEGIES,
} from '@rx-angular/cdk/render-strategies';
import { HydrationTracker } from '@rx-angular/cdk/ssr';
import { provideScheduledHydration } from '@rx-angular/template/hydrate';
import { provideVirtualViewConfig } from '@rx-angular/template/virtual-view';
import { switchMap, tap } from 'rxjs';
import { routes } from './app.routes';

/** Set by the build: the `zone` configurations run the app with zone.js. */
declare const SSR_HYDRATION_ZONE: boolean;

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideClientHydration(withEventReplay()),
    provideScheduledHydration(),
    provideBrowserGlobalErrorListeners(),
    SSR_HYDRATION_ZONE
      ? provideZoneChangeDetection({ eventCoalescing: true })
      : [],

    provideRxRenderStrategies(() => {
      const hydrationTracker = inject(HydrationTracker);
      const strategyFactory = (name: string) => {
        return {
          [name]: {
            name,
            work: hydrationTracker.isFullyHydrated()
              ? RX_CONCURRENT_STRATEGIES[name].work
              : (cdRef) => cdRef.markForCheck(),
            behavior: ({ work, scope, ngZone }) => {
              return (o$) =>
                o$.pipe(
                  switchMap(() =>
                    hydrationTracker.isFullyHydrated$.pipe((o$) =>
                      hydrationTracker.isFullyHydrated()
                        ? RX_CONCURRENT_STRATEGIES[name].behavior({
                            work,
                            scope,
                            ngZone,
                          })(o$)
                        : o$.pipe(tap(work)),
                    ),
                  ),
                );
            },
          },
        };
      };
      return {
        customStrategies: {
          ...['immediate', 'userBlocking', 'normal', 'low', 'idle'].reduce(
            (previousValue, currentValue) => {
              return { ...previousValue, ...strategyFactory(currentValue) };
            },
            {},
          ),
        },
      };
    }),

    provideVirtualViewConfig(() => {
      const hydrationTracker = inject(HydrationTracker);
      return {
        enabled: hydrationTracker.isFullyHydrated,
      };
    }),
  ],
};
