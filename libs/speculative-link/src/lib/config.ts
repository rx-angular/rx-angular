import { InjectionToken, Provider } from '@angular/core';
import { Route } from '@angular/router';

export interface SpeculativeLinkConfig {
  /**
   * Cancel a link's scheduled `preResolve` calls when the link leaves the
   * viewport before they run. They are always cancelled when the link is
   * destroyed. Chunks are preloaded only for links that are in the viewport
   * when the preload runs, whatever this is set to.
   *
   * @default true
   */
  cancelOnViewportExit: boolean;
  /**
   * Decides whether to speculate for a route: preload its chunk and run its
   * `preResolve`. A route with `data: { preload: false }` is always skipped.
   *
   * @default skips speculation when Save-Data is on or the connection is 2G
   */
  shouldSpeculate: (route: Route) => boolean;
}

const defaultConfig: SpeculativeLinkConfig = {
  cancelOnViewportExit: true,
  shouldSpeculate: () => {
    const connection = (
      globalThis.navigator as
        | { connection?: { saveData?: boolean; effectiveType?: string } }
        | undefined
    )?.connection;
    return !connection?.saveData && !connection?.effectiveType?.includes('2g');
  },
};

export const SPECULATIVE_LINK_CONFIG =
  new InjectionToken<SpeculativeLinkConfig>('SPECULATIVE_LINK_CONFIG', {
    providedIn: 'root',
    factory: () => defaultConfig,
  });

/** Overrides the defaults of `SpeculativeLinkConfig`. */
export function provideSpeculativeLinkConfig(
  config: Partial<SpeculativeLinkConfig>,
): Provider {
  return {
    provide: SPECULATIVE_LINK_CONFIG,
    useValue: { ...defaultConfig, ...config },
  };
}

/** Whether speculation is allowed for the route, by its `data.preload` flag and the config. */
export function canSpeculate(
  config: SpeculativeLinkConfig,
  route: Route,
): boolean {
  return route.data?.['preload'] !== false && config.shouldSpeculate(route);
}
