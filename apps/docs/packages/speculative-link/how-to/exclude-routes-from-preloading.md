---
title: 'How to keep a route out of preloading'
package: speculative-link
sidebar_label: 'Keep a route out'
sidebar_position: 3
tags: [speculative-link, guides]
---

# How to keep a route out of preloading

## Goal

Stop a lazy route from loading ahead of the navigation, even when a marked link
to it is on screen. Use it for large routes that few users open, and for areas
only some users may enter.

## Steps

1. **Set [`preload: false`](../reference/route-data.md#preload)** in the `data`
   of the lazy route.

   ```ts title="app.routes.ts"
   import { Routes } from '@angular/router';

   export const routes: Routes = [
     {
       path: 'admin',
       loadChildren: () => import('./admin/admin.routes').then((m) => m.ADMIN_ROUTES),
       // highlight-next-line
       data: { preload: false },
     },
   ];
   ```

2. **Leave the links as they are.** A link to the route can keep its
   `speculativeLink`, which is useful when one template renders links to many
   routes. The route loads on navigation, as it would without the package.

   ```html
   <a routerLink="/admin" speculativeLink="/admin">Admin</a>
   ```

3. **Use a rule for many routes.** [`shouldSpeculate`](../reference/provide-speculative-link-config.md#shouldspeculate)
   is asked for every route. It replaces the default rule, which loads nothing
   when the browser has Save-Data turned on or reports a 2G connection.

   ```ts title="app.config.ts"
   import { ApplicationConfig } from '@angular/core';
   import { provideRouter } from '@angular/router';
   import { provideSpeculativeLinkConfig, withSpeculativeLinkPreloading } from '@rx-angular/speculative-link';
   import { routes } from './app.routes';

   export const appConfig: ApplicationConfig = {
     providers: [
       provideRouter(routes, withSpeculativeLinkPreloading()),
       // highlight-start
       provideSpeculativeLinkConfig({
         shouldSpeculate: (route) => route.data?.['area'] !== 'backoffice',
       }),
       // highlight-end
     ],
   };
   ```

Both ways stop the route itself and the lazy routes inside it, since those are
only known once it has loaded. The [`preResolve`](../reference/route-data.md#preresolve)
of the route doesn't run either. `preload: false` wins over the rule.

`preload: false` counts for the route it is set on. A child route declared in
the same config, under `children`, needs the flag as well.

## Result

With a link to the route on screen, the Network panel shows no request for the
route's chunk. The chunk is requested on the click.

## Demo

Two routes of the demo set `preload: false`: Reports and Admin. Their links
stay unloaded in the viewport, and a click on them waits.

<Demo id="speculative-link-essentials" />

## See also

- Reference: [Route data](../reference/route-data.md)
- Reference: [`provideSpeculativeLinkConfig`](../reference/provide-speculative-link-config.md)
- How-to: [Preload the routes of visible links](./preload-routes-of-visible-links.md)
