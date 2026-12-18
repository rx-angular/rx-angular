---
title: 'withSpeculativeLinkPreloading'
package: speculative-link
sidebar_label: 'withSpeculativeLinkPreloading'
sidebar_position: 2
tags: [speculative-link, api-reference]
---

# withSpeculativeLinkPreloading

`withSpeculativeLinkPreloading` is a feature for `provideRouter()`. It registers
the preloading strategy that loads a lazy route when a
[`speculativeLink`](./speculative-link.md) to it is in the viewport. Without
it, no route is preloaded. The [`preResolve`](./route-data.md#preresolve)
callbacks run either way.

> **Why it matters:** see [How speculative link works](/docs/concepts/how-speculative-link-works).

## Signature

```ts
function withSpeculativeLinkPreloading(): PreloadingFeature;
```

It takes no parameters.

## Returns

A `PreloadingFeature` of `@angular/router`, the same kind of feature
`withPreloading()` returns. The router takes one preloading strategy, so use it
in place of `withPreloading()`.

## The strategy

The router asks the strategy about every lazy route that hasn't loaded yet:
after each navigation, and when a `speculativeLink` enters the viewport, once
for all links that enter together.
The strategy loads a route when all of these are true:

- The strategy didn't request the route before. A preload that failed is
  forgotten, so the route is tried again the next time.
- The route doesn't set [`preload: false`](./route-data.md#preload).
- [`shouldSpeculate`](./provide-speculative-link-config.md#shouldspeculate)
  returns `true` for the route. By default it does unless the browser has
  Save-Data turned on or reports a `2g` or `slow-2g` connection.
- A `speculativeLink` in the viewport leads to the route or through it. See
  [the URL](./speculative-link.md#the-url) for how a link matches a route.

## Import path

```ts
import { withSpeculativeLinkPreloading } from '@rx-angular/speculative-link';
```

## Minimal example

```ts title="app.config.ts"
import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { withSpeculativeLinkPreloading } from '@rx-angular/speculative-link';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes, withSpeculativeLinkPreloading())],
};
```

The feature is made for `provideRouter()`. The strategy class behind it isn't
exported, so `RouterModule.forRoot()` can't register it.

## Demo

The demos app registers the feature in its `main.ts`. The demo shows what it
loads.

<DemoLinks ids={['speculative-link-essentials', 'speculative-link-setup']} />

## See also

- How-to: [Preload the routes of visible links](../how-to/preload-routes-of-visible-links.md)
- Reference: [`SpeculativeLink`](./speculative-link.md)
- Reference: [`provideSpeculativeLinkConfig`](./provide-speculative-link-config.md)
- Reference: [Route data](./route-data.md)
