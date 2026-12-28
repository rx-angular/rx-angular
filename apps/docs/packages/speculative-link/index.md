---
id: overview
title: '@rx-angular/speculative-link'
package: speculative-link
sidebar_label: 'Overview'
sidebar_position: 0
tags: [speculative-link, api-reference]
---

# `@rx-angular/speculative-link`

`@rx-angular/speculative-link` loads a lazy route before the user navigates to
it. A link marked with `speculativeLink` preloads the chunk of its route and
can fetch the route's data as soon as it enters the viewport, so the click
shows the next page without a wait.

- **Viewport-aware preloading.** One `IntersectionObserver` watches the marked
  links. Only routes the user can see a link to are loaded, not every lazy
  route of the app.
- **Built on the Angular router.** It plugs into the router as a preloading
  strategy, so the router loads the chunks and keeps them like any other lazy
  route.
- **Data prefetching.** A `preResolve` callback in the route's `data` runs
  when a link to the route enters the viewport, with the route params and
  access to `inject()`.
- **Nothing for links the user scrolls past.** A link that leaves the viewport
  before the browser got to it loads no chunk and runs no `preResolve`.
- **Opt-out per route or by rule.** `data: { preload: false }` keeps one route
  out. `provideSpeculativeLinkConfig` decides for all routes with a function.
- **Respects the connection.** By default, nothing loads when the browser asks
  to save data or reports a 2G connection.
- **SSR safe.** On the server the directive does nothing.

## When to use it

Reach for it when navigations in your app wait for a lazy chunk, for data, or
for both, and the next page is one of the links on screen: lists, menus, cards,
search results.

- Faster navigations between routes, and a better
  [Largest Contentful Paint of soft navigations](https://developer.chrome.com/docs/web-platform/soft-navigations-experiment)
- Less to download than with `PreloadAllModules`, because off-screen links load
  nothing
- No change to how routes are declared or how links navigate

Skip it for routes that have to stay unloaded until the user is allowed in. The
route guards don't run while a route preloads. See the
[limitations](./reference/speculative-link.md#limitations).

## Install

```bash
npm install @rx-angular/speculative-link
```

The package needs `@angular/router >=22.0.0`. Then register the preloading
strategy and mark your links.
[Preload the routes of visible links](./how-to/preload-routes-of-visible-links.md)
walks through it.

## Quick look

```ts title="app.config.ts"
import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { withSpeculativeLinkPreloading } from '@rx-angular/speculative-link';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes, withSpeculativeLinkPreloading())],
};
```

```ts title="product-list.component.ts"
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SpeculativeLink } from '@rx-angular/speculative-link';

@Component({
  selector: 'app-product-list',
  imports: [RouterLink, SpeculativeLink],
  template: `
    @for (product of products(); track product.id) {
      <a [routerLink]="['/products', product.id]" [speculativeLink]="'/products/' + product.id">
        {{ product.name }}
      </a>
    }
  `,
})
export class ProductListComponent {
  readonly products = input.required<{ id: string; name: string }[]>();
}
```

## See it running

Scroll the list and watch each link load its route. Then click a link that is
loaded, and one of the routes that opted out.

<Demo id="speculative-link-essentials" />

## Where to go next

- **How-to:** [Preload the routes of visible links](./how-to/preload-routes-of-visible-links.md)
  sets the package up. [Prefetch the data of a route](./how-to/prefetch-route-data.md)
  adds `preResolve`, and
  [Keep a route out of preloading](./how-to/exclude-routes-from-preloading.md)
  covers the opt-out.
- **Reference:** [`SpeculativeLink`](./reference/speculative-link.md), the
  directive, [`withSpeculativeLinkPreloading`](./reference/with-speculative-link-preloading.md),
  the router feature, [`provideSpeculativeLinkConfig`](./reference/provide-speculative-link-config.md),
  the app-wide options, and the [route data](./reference/route-data.md) the
  package reads.
- **Concept:** [How speculative link works](/docs/concepts/how-speculative-link-works)
  explains what happens between a link entering the viewport and the click.

## Credits

The package is inspired by the
[Speculation Rules API](https://developer.mozilla.org/en-US/docs/Web/API/Speculation_Rules_API),
[quicklink](https://github.com/GoogleChromeLabs/quicklink) and
[ngx-quicklink](https://github.com/mgechev/ngx-quicklink).
