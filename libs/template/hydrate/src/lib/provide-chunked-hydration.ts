import {
  ElementRef,
  EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  PendingTasks,
} from '@angular/core';
import {
  INTERNAL_RX_CHUNKED_HYDRATION_TOKEN,
  INTERNAL_RX_NO_HYDRATION,
  PLATFORM,
  type RxChunkedHydration,
  type RxHydrationBoundary,
} from '@rx-angular/cdk/ssr';
import { defer } from 'rxjs';
import { finalize, tap } from 'rxjs/operators';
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
 * It does nothing for a view that was not server-rendered. A directive inside
 * of a `@defer (hydrate …)` block takes part when the block hydrates.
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
 * @docsCategory provideChunkedHydration
 * @docsPage provideChunkedHydration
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
  const { isServer, isServerRendered } = inject(PLATFORM);
  if (isServer) {
    return serverHydration();
  }
  return isServerRendered ? browserHydration() : () => INTERNAL_RX_NO_HYDRATION;
}

/** Every view has to be in the page before Angular serializes it. */
function serverHydration(): RxChunkedHydration {
  const pendingTasks = inject(PendingTasks);
  const boundary = createBoundary(() => pendingTasks.add());

  return () => boundary;
}

/** Only a view that is being hydrated has server-rendered DOM to claim. */
function browserHydration(): RxChunkedHydration {
  const hydrationWindow = inject(RxHydrationWindow);
  const boundary = createBoundary(() => hydrationWindow.hold());

  return () =>
    hydrationWindow.canClaim(inject<ElementRef<Node>>(ElementRef).nativeElement)
      ? boundary
      : INTERNAL_RX_NO_HYDRATION;
}

function createBoundary(
  hold: RxHydrationBoundary['hold'],
): RxHydrationBoundary {
  return {
    hold,
    holdWhileRendering: (render) => (values$) =>
      defer(() => {
        let release: VoidFunction | null = null;
        const settle = () => {
          release?.();
          release = null;
        };
        return render(
          // One task for a pass, however many values it was superseded by.
          values$.pipe(tap(() => (release ??= hold()))),
        ).pipe(
          // A pass reports back after its views are created. The directives
          // inside of them have taken their own task by then.
          tap(settle),
          // Covers a directive that is destroyed before its pass ran.
          finalize(settle),
        );
      }),
  };
}
