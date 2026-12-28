---
title: 'provideSpeculativeLinkConfig'
package: speculative-link
sidebar_label: 'provideSpeculativeLinkConfig'
sidebar_position: 3
tags: [speculative-link, api-reference]
demo: none # app-wide configuration, nothing to try in isolation
---

# provideSpeculativeLinkConfig

`provideSpeculativeLinkConfig` overrides the defaults of the package for the
whole app. It sets which routes may be loaded ahead, and whether the
`preResolve` calls of a link that left the viewport still run. The package
works without it.

> **Why it matters:** see [How speculative link works](/docs/concepts/how-speculative-link-works).

## Signature

```ts
function provideSpeculativeLinkConfig(config: Partial<SpeculativeLinkConfig>): Provider;

interface SpeculativeLinkConfig {
  cancelOnViewportExit: boolean;
  shouldSpeculate: (route: Route) => boolean;
}
```

## Parameters

| Parameter | Type                             | Description                                                       |
| --------- | -------------------------------- | ----------------------------------------------------------------- |
| `config`  | `Partial<SpeculativeLinkConfig>` | The options to change. An option you leave out keeps its default. |

## Options

| Option                                          | Type                        | Default                                   | Description                                                                                    |
| ----------------------------------------------- | --------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------- |
| [`cancelOnViewportExit`](#cancelonviewportexit) | `boolean`                   | `true`                                    | Cancel the scheduled `preResolve` calls of a link when it leaves the viewport before they ran. |
| [`shouldSpeculate`](#shouldspeculate)           | `(route: Route) => boolean` | `false` with Save-Data or a 2G connection | Whether a route may be preloaded and its [`preResolve`](./route-data.md#preresolve) run.       |

### `cancelOnViewportExit`

A link that enters the viewport schedules its `preResolve` calls, and they run
when the browser is idle. By default they are cancelled when the link leaves
the viewport before that, so a link the user scrolls past starts no request.
They are scheduled again when the link comes back.

Set to `false`, the calls still run after the link left.

The option doesn't change which chunks load. The preloading strategy loads
routes for the links that are in the viewport when it runs, so the chunk of a
link that left isn't loaded either way.

The calls of a link that is destroyed are always cancelled.

### `shouldSpeculate`

The function gets a route of the route config and returns whether the package
may speculate for it. For a route it answers `false` to, the chunk isn't
preloaded and the `preResolve` doesn't run.

- It replaces the default. The default returns `false` when the browser has
  Save-Data turned on or reports a `2g` or `slow-2g` connection through
  `navigator.connection`. Add that check to your function to keep it.
- [`preload: false`](./route-data.md#preload) on a route wins. The function
  isn't asked for that route.
- It is called for every lazy route the router's preloader looks at, and before
  every `preResolve`. Keep it cheap and synchronous.
- It doesn't run in an injection context, so `inject()` isn't available.
- `route.path` is the path of that route alone, not the full URL.

## Returns

A `Provider`. Add it to the providers of the application.

## Import path

```ts
import { provideSpeculativeLinkConfig, type SpeculativeLinkConfig } from '@rx-angular/speculative-link';
```

## Minimal example

```ts title="app.config.ts"
import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideSpeculativeLinkConfig, withSpeculativeLinkPreloading } from '@rx-angular/speculative-link';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withSpeculativeLinkPreloading()),
    provideSpeculativeLinkConfig({
      // Keep the preResolve calls of a link that left the viewport.
      cancelOnViewportExit: false,
      // Speculate for every route but the reports. Replaces the Save-Data and 2G check.
      shouldSpeculate: (route) => !route.path?.startsWith('reports'),
    }),
  ],
};
```

## See also

- How-to: [Keep a route out of preloading](../how-to/exclude-routes-from-preloading.md)
- Reference: [`SpeculativeLink`](./speculative-link.md)
- Reference: [`withSpeculativeLinkPreloading`](./with-speculative-link-preloading.md)
- Reference: [Route data](./route-data.md)
- Concept: [How speculative link works](/docs/concepts/how-speculative-link-works)
