---
title: 'SpeculativeLink'
package: speculative-link
sidebar_label: 'SpeculativeLink'
sidebar_position: 1
tags: [speculative-link, api-reference]
---

# SpeculativeLink

`SpeculativeLink` marks an element as a link to a route of the app. When the
element enters the viewport, the lazy routes its URL leads to are preloaded and
the [`preResolve`](./route-data.md#preresolve) callbacks of the routes run. The
preloading needs the strategy that
[`withSpeculativeLinkPreloading`](./with-speculative-link-preloading.md)
registers.

> **Why it matters:** see [How speculative link works](/docs/concepts/how-speculative-link-works).

## Import

```ts
import { SpeculativeLink } from '@rx-angular/speculative-link';
```

| Directive         | Selector            | Role                                                           |
| ----------------- | ------------------- | -------------------------------------------------------------- |
| `SpeculativeLink` | `[speculativeLink]` | Observes its host element and preloads the route of its input. |

## Inputs

| Input             | Type     | Default  | Description                                                             |
| ----------------- | -------- | -------- | ----------------------------------------------------------------------- |
| `speculativeLink` | `string` | required | The URL the link leads to, as you would pass it to `router.parseUrl()`. |

The directive has no outputs.

## The URL

- An app URL like `/products/42` is parsed with the router.
- An absolute URL is used when it is an `http:` or `https:` URL with the
  origin of the page: the same protocol, host and port. Its path is read without the base href of the app. A
  URL of another origin is ignored, and so are `mailto:` and `tel:` links. The
  element isn't observed then, nor with an empty value.
- A route matches when its full path is the URL. A route that can have child
  routes, with `children` or `loadChildren` and without `pathMatch: 'full'`,
  also matches a longer URL. So `/products/42` loads a lazy route `products`
  and the route `products/:id` inside it.
- A route param matches any segment, and a route with a custom `matcher` is
  asked for its match. A route in a named outlet matches when the URL has that
  outlet. The query and the fragment aren't part of the match.
- When the input changes, the `preResolve` calls scheduled for the old URL are
  cancelled. If the element is in the viewport, the new URL is handled right
  away.

The directive doesn't navigate and doesn't read `routerLink` or `href`. Use it
next to them, on any element.

## When a link counts as visible

One `IntersectionObserver` is shared by every `speculativeLink` of the app. It
observes against the browser viewport and reports a link once 10% of it is
visible.

The work that follows is scheduled with `requestIdleCallback`, or a timeout
where that isn't available:

- **One run of the router's preloader** for all links that entered the
  viewport together. It loads routes for the links that are in the viewport
  when it runs, so a link that left by then loads nothing.
- **The `preResolve` callbacks** of the routes the URL of the link matches.
  When the link leaves the viewport before they ran, they are cancelled, and
  scheduled again when it comes back.
  [`cancelOnViewportExit`](./provide-speculative-link-config.md#cancelonviewportexit)
  changes that. The calls of a link that is destroyed are always cancelled.

A link in the viewport also has its route preloaded after every navigation,
when the router runs its preloading strategy.

## When nothing is preloaded

- On the server, and in browsers without `IntersectionObserver`.
- When the browser has Save-Data turned on, or reports a `2g` or `slow-2g`
  connection through `navigator.connection`. This is the default of
  [`shouldSpeculate`](./provide-speculative-link-config.md#shouldspeculate),
  which you can replace.
- For a route with [`preload: false`](./route-data.md#preload) in its `data`.
- For a `loadChildren` route with a `canLoad` guard. The Angular router doesn't
  preload these.
- For a route that is loaded already. The router keeps it.

## Limitations

- **Guards don't run.** `canActivate`, `canActivateChild` and `canMatch` are
  not checked while a route preloads, and `preResolve` runs without them. Set
  `preload: false` on a route that has to stay unloaded, and keep work that
  needs a permission out of `preResolve`.
- **The observer has no options.** The root, the margin and the threshold are
  fixed.
- **The URL is a string.** An array of router commands, as `routerLink` takes
  it, isn't supported.

## Minimal example

```ts
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SpeculativeLink } from '@rx-angular/speculative-link';

@Component({
  selector: 'app-nav',
  imports: [RouterLink, SpeculativeLink],
  template: `<a routerLink="/orders" speculativeLink="/orders">Orders</a>`,
})
export class NavComponent {}
```

## Demo

<Demo id="speculative-link-essentials" />

## See also

- How-to: [Preload the routes of visible links](../how-to/preload-routes-of-visible-links.md)
- How-to: [Prefetch the data of a route](../how-to/prefetch-route-data.md)
- Reference: [`withSpeculativeLinkPreloading`](./with-speculative-link-preloading.md)
- Reference: [`provideSpeculativeLinkConfig`](./provide-speculative-link-config.md)
- Reference: [Route data](./route-data.md)
- Concept: [How speculative link works](/docs/concepts/how-speculative-link-works)
