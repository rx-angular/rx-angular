import {
  ApplicationRef,
  ElementRef,
  EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  PendingTasks,
} from '@angular/core';
import { pipe } from 'rxjs';
import { finalize, tap } from 'rxjs/operators';
import { PLATFORM } from './platform';
import {
  INTERNAL_RX_NOOP_SCHEDULED_HYDRATION,
  INTERNAL_RX_SCHEDULED_HYDRATION_TOKEN,
  type RxHydrationBoundary,
} from './scheduled-hydration';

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
 * It does nothing for a view that was not server-rendered. A directive inside
 * of a `@defer (hydrate …)` block takes part when the block hydrates.
 *
 * On the server, the directives keep the application unstable in the same way.
 * Angular sends the page once every queued view is rendered.
 *
 * @example
 * ```ts
 * // app.config.ts
 * import { provideClientHydration } from '@angular/platform-browser';
 * import { provideScheduledHydration } from '@rx-angular/cdk/ssr';
 *
 * export const appConfig: ApplicationConfig = {
 *   providers: [provideClientHydration(), provideScheduledHydration()],
 * };
 * ```
 *
 * @docsCategory provideScheduledHydration
 * @docsPage provideScheduledHydration
 * @publicApi
 * @developerPreview
 */
export function provideScheduledHydration(): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: INTERNAL_RX_SCHEDULED_HYDRATION_TOKEN,
      useFactory: scheduledHydration,
    },
  ]);
}

function scheduledHydration() {
  const { isBrowser, isServerRendered } = inject(PLATFORM);
  const appRef = inject(ApplicationRef);
  const pendingTasks = inject(PendingTasks);
  // Angular sends the page, or deletes unclaimed server DOM, when the
  // application is stable. It deletes again after each `@defer (hydrate …)`
  // block that hydrates later.
  let open = false;

  const hold = () => (open ? pendingTasks.add() : null);
  const boundary: RxHydrationBoundary = {
    hold,
    holdWhile: (render) => {
      let release: VoidFunction | null = null;
      const start = () => {
        release ??= hold();
      };
      const end = () => {
        release?.();
        release = null;
      };
      return pipe(tap(start), render, tap(end), finalize(end));
    },
  };

  return () => {
    const anchor: Node = inject(ElementRef).nativeElement;
    // A view that hydrates is in the document already. A view the browser
    // creates itself is built detached and inserted afterwards.
    if (isBrowser && !(isServerRendered && anchor.isConnected)) {
      return INTERNAL_RX_NOOP_SCHEDULED_HYDRATION;
    }
    if (!open) {
      open = true;
      // The directives of this change detection pass take their task first.
      queueMicrotask(() => appRef.whenStable().then(() => (open = false)));
    }
    return boundary;
  };
}
