import {
  EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  PendingTasks,
} from '@angular/core';
import {
  INTERNAL_RX_CHUNKED_HYDRATION_TOKEN,
  type RxChunkedHydration,
} from '@rx-angular/cdk/ssr';
import { createBoundary } from './hydration-boundary';

/**
 * @description
 *
 * Lets the server wait for the views the template directives have queued.
 *
 * Angular serializes the page the first time the application is stable. A
 * zoneless application is stable while `*rxLet`, `*rxIf` and `*rxFor` still
 * have views queued on the scheduler, and sends the page without them. With
 * this provider the directives keep the application unstable until every
 * queued view is rendered.
 *
 * It belongs in the server's config, which is merged over the shared one
 * with `provideChunkedHydration()` in it.
 *
 * @example
 * ```ts
 * // app.config.server.ts
 * import { provideServerRendering, withRoutes } from '@angular/ssr';
 * import { provideServerChunkedHydration } from '@rx-angular/template/hydrate';
 *
 * const serverConfig: ApplicationConfig = {
 *   providers: [
 *     provideServerRendering(withRoutes(serverRoutes)),
 *     provideServerChunkedHydration(),
 *   ],
 * };
 *
 * export const config = mergeApplicationConfig(appConfig, serverConfig);
 * ```
 *
 * @docsCategory provideChunkedHydration
 * @docsPage provideChunkedHydration
 * @publicApi
 * @developerPreview
 */
export function provideServerChunkedHydration(): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: INTERNAL_RX_CHUNKED_HYDRATION_TOKEN,
      useFactory: serverChunkedHydration,
    },
  ]);
}

function serverChunkedHydration(): RxChunkedHydration {
  const pendingTasks = inject(PendingTasks);
  const boundary = createBoundary(() => pendingTasks.add());

  return () => boundary;
}
