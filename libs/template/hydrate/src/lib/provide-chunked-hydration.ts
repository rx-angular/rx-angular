import {
  EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
} from '@angular/core';
import { RxStrategyCredentials } from '@rx-angular/cdk/render-strategies';
import { finalize, tap } from 'rxjs/operators';
import {
  INTERNAL_RX_CHUNKED_HYDRATION_TOKEN,
  RxChunkedHydration,
} from './chunked-hydration';
import { RxHydrationWindow } from './hydration-window';

/**
 * @description
 *
 * Lets the template directives hydrate what the server rendered, one
 * scheduled task at a time.
 *
 * `*rxLet`, `*rxIf`, `*rxFor` and `rxVirtualView` create their views on
 * RxAngular's concurrent scheduler, after the first change detection pass.
 * Angular deletes the server-rendered DOM that nobody has claimed the first
 * time the application is stable, which is before those views exist: the
 * directives render everything again.
 *
 * With this provider, a directive whose template was rendered on the server
 * keeps the application unstable while a render pass is queued. The views it
 * creates claim the server-rendered DOM, and the scheduler yields to the
 * browser in between, so a large page hydrates in tasks instead of one.
 *
 * On the server it keeps the application unstable the same way, so the page
 * is serialized with every queued view in it. A zoneless application would
 * send the page without them otherwise.
 *
 * It does nothing in an application that was not server-rendered, and once
 * the application was stable for the first time.
 *
 * @example
 * ```ts
 * // app.config.ts
 * import { provideClientHydration } from '@angular/platform-browser';
 * import { provideChunkedHydration } from '@rx-angular/template/hydrate';
 *
 * export const appConfig: ApplicationConfig = {
 *   providers: [provideClientHydration(), provideChunkedHydration()],
 * };
 * ```
 *
 * @docsCategory RxHydrate
 * @docsPage RxHydrate
 * @publicApi
 * @developerPreview
 */
export function provideChunkedHydration(): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: INTERNAL_RX_CHUNKED_HYDRATION_TOKEN,
      useFactory: chunkedHydration,
    },
  ]);
}

function chunkedHydration(): RxChunkedHydration {
  const hydrationWindow = inject(RxHydrationWindow);

  return (anchor) => {
    if (!hydrationWindow.rendersOnServer && !hydrationWindow.canClaim(anchor)) {
      return null;
    }
    let release: VoidFunction | null = null;
    const settle = () => {
      release?.();
      release = null;
    };
    return {
      hold: () => hydrationWindow.hold(),
      holdWhileRendering: (render) => (values$) =>
        render(
          // One task for a pass, however many values it was superseded by.
          values$.pipe(tap(() => (release ??= hydrationWindow.hold()))),
        ).pipe(
          // A pass reports back after its views are created. The directives
          // inside of them have taken their own task by then.
          tap(settle),
          // Covers a directive that is destroyed before its pass ran.
          finalize(settle),
        ),
      guard: (strategies) => settleOnError(strategies, settle),
    };
  };
}

/**
 * The concurrent strategies run their work in a task of the scheduler, where
 * an error leaves the stream of the render pass untouched: it neither reports
 * back nor fails. Nothing else would ever settle that pass.
 */
function settleOnError<S extends Record<string, RxStrategyCredentials>>(
  strategies: S,
  settle: VoidFunction,
): S {
  const guarded: Record<string, RxStrategyCredentials> = {};
  for (const [name, strategy] of Object.entries(strategies)) {
    guarded[name] = {
      ...strategy,
      behavior: (config) =>
        strategy.behavior({
          ...config,
          work: () => {
            try {
              return config.work();
            } catch (error) {
              settle();
              throw error;
            }
          },
        }),
    };
  }
  return guarded as S;
}
