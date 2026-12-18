---
title: 'How to preload the routes of visible links'
package: speculative-link
sidebar_label: 'Preload visible links'
sidebar_position: 1
tags: [speculative-link, guides]
---

# How to preload the routes of visible links

## Goal

Load the chunk of a lazy route as soon as a link to it enters the viewport, so
the navigation doesn't wait for the download. This recipe assumes your routes
are lazy, with `loadComponent` or `loadChildren`. For what happens under the
hood, see [How speculative link works](/docs/concepts/how-speculative-link-works).

## Steps

1. **Install the package.**

   ```bash
   npm install @rx-angular/speculative-link
   ```

2. **Register the preloading strategy** with the router. Without it the
   directive finds no route to load.

   ```ts title="app.config.ts"
   import { ApplicationConfig } from '@angular/core';
   import { provideRouter } from '@angular/router';
   // highlight-next-line
   import { withSpeculativeLinkPreloading } from '@rx-angular/speculative-link';
   import { routes } from './app.routes';

   export const appConfig: ApplicationConfig = {
     providers: [
       // highlight-next-line
       provideRouter(routes, withSpeculativeLinkPreloading()),
     ],
   };
   ```

   The router takes one preloading strategy. Remove `withPreloading(...)` if
   you have one.

3. **Mark the links** with [`speculativeLink`](../reference/speculative-link.md)
   and pass the URL the link leads to. The directive doesn't read `routerLink`
   or `href`, so pass the URL to both.

   ```ts title="nav.component.ts"
   import { Component } from '@angular/core';
   import { RouterLink } from '@angular/router';
   // highlight-next-line
   import { SpeculativeLink } from '@rx-angular/speculative-link';

   @Component({
     selector: 'app-nav',
     // highlight-next-line
     imports: [RouterLink, SpeculativeLink],
     template: `
       <a routerLink="/orders" speculativeLink="/orders">Orders</a>
       <a routerLink="/customers" speculativeLink="/customers">Customers</a>
     `,
   })
   export class NavComponent {}
   ```

4. **Bind the URL for links you render from data.** The URL is a string, as
   you would pass it to `router.navigateByUrl()`.

   ```html
   @for (order of orders(); track order.id) {
   <a [routerLink]="['/orders', order.id]" [speculativeLink]="'/orders/' + order.id"> Order {{ order.id }} </a>
   }
   ```

   A link to `/orders/42` loads every lazy route on the way there: the route
   `orders` with its `loadChildren`, and `orders/:id` inside it.

## Result

Open the Network panel of the browser's DevTools and load a page with marked
links. The chunks of their routes are requested once the links are on screen,
without a click. Scroll more links into view and more chunks follow. A click on
one of these links requests no chunk.

A link that leaves the screen before the browser got to it requests no chunk.
By default, nothing is requested either when the browser has Save-Data turned
on or reports a 2G connection.
[`shouldSpeculate`](../reference/provide-speculative-link-config.md#shouldspeculate)
replaces that rule.

## Demo

<Demo id="speculative-link-essentials" />

## See also

- How-to: [Prefetch the data of a route](./prefetch-route-data.md)
- How-to: [Keep a route out of preloading](./exclude-routes-from-preloading.md)
- Reference: [`SpeculativeLink`](../reference/speculative-link.md)
- Reference: [`withSpeculativeLinkPreloading`](../reference/with-speculative-link-preloading.md)
- Reference: [`provideSpeculativeLinkConfig`](../reference/provide-speculative-link-config.md)
- Concept: [How speculative link works](/docs/concepts/how-speculative-link-works)
