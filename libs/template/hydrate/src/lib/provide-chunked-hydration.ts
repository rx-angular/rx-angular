import {
  ElementRef,
  EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
} from '@angular/core';
import {
  INTERNAL_RX_CHUNKED_HYDRATION_TOKEN,
  INTERNAL_RX_NO_HYDRATION,
  type RxChunkedHydration,
} from '@rx-angular/cdk/ssr';
import { createBoundary } from './hydration-boundary';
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

function chunkedHydration(): RxChunkedHydration {
  const hydrationWindow = inject(RxHydrationWindow);
  const boundary = createBoundary(() => hydrationWindow.hold());

  return () =>
    hydrationWindow.canClaim(inject<ElementRef<Node>>(ElementRef).nativeElement)
      ? boundary
      : INTERNAL_RX_NO_HYDRATION;
}
