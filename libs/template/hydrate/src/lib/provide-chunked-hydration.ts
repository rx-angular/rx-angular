import {
  ApplicationRef,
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
} from '@rx-angular/cdk/ssr';
import { createBoundary } from './hydration-boundary';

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
 * This is the browser's side. The server needs
 * `provideServerChunkedHydration()`.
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

function chunkedHydration() {
  const { isServerRendered } = inject(PLATFORM);
  const appRef = inject(ApplicationRef);
  const pendingTasks = inject(PendingTasks);
  // Angular deletes unclaimed server DOM when the application is stable, and
  // again after each `@defer (hydrate …)` block that hydrates later.
  let claimable = false;
  const boundary = createBoundary(() =>
    claimable ? pendingTasks.add() : null,
  );

  return () => {
    const anchor: Node = inject(ElementRef).nativeElement;
    // A view that hydrates is in the document already. A view the client
    // creates is built detached and inserted afterwards.
    if (!isServerRendered || !anchor.isConnected) {
      return INTERNAL_RX_NO_HYDRATION;
    }
    if (!claimable) {
      claimable = true;
      // The directives of this change detection pass take their task first.
      queueMicrotask(() => appRef.whenStable().then(() => (claimable = false)));
    }
    return boundary;
  };
}
