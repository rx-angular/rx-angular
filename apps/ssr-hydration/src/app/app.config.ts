import {
  ApplicationConfig,
  inject,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import {
  provideClientHydration,
  withEventReplay,
  withNoIncrementalHydration,
} from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import {
  provideRxRenderStrategies,
  RX_CONCURRENT_STRATEGIES,
} from '@rx-angular/cdk/render-strategies';
import { HydrationTracker } from '@rx-angular/cdk/ssr';
import { provideVirtualViewConfig } from '@rx-angular/template/virtual-view';
import { switchMap, tap } from 'rxjs';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideClientHydration(withEventReplay(), withNoIncrementalHydration()),
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),

    provideRxRenderStrategies(() => {
      const hydrationTracker = inject(HydrationTracker);
      const strategyFactory = (name: string) => {
        return {
          [name]: {
            name,
            work: hydrationTracker.isFullyHydrated()
              ? RX_CONCURRENT_STRATEGIES[name].work
              : (cdRef) => cdRef.markForCheck(),
            behavior: (params) => {
              return (o$) =>
                o$.pipe(
                  switchMap(() =>
                    hydrationTracker.isFullyHydrated$.pipe((o$) =>
                      hydrationTracker.isFullyHydrated()
                        ? RX_CONCURRENT_STRATEGIES[name].behavior(params)(o$)
                        : o$.pipe(tap(params.work)),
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
