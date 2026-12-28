---
title: 'Route data'
package: speculative-link
sidebar_label: 'Route data'
sidebar_position: 4
tags: [speculative-link, api-reference]
---

# Route data

`@rx-angular/speculative-link` reads two fields from the `data` of a route.
Both are optional.

| Field                       | Type           | Default | Description                                                   |
| --------------------------- | -------------- | ------- | ------------------------------------------------------------- |
| [`preload`](#preload)       | `boolean`      | `true`  | Set to `false`, the package does nothing ahead for the route. |
| [`preResolve`](#preresolve) | `PreResolveFn` | none    | Runs when a link that leads to the route enters the viewport. |

```ts
import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { PreResolveFn } from '@rx-angular/speculative-link';

export const routes: Routes = [
  {
    path: 'products/:id',
    loadComponent: () => import('./product.component').then((m) => m.ProductComponent),
    data: {
      preResolve: (({ params }) => {
        inject(ProductStore).prefetch(params['id']);
      }) satisfies PreResolveFn,
    },
  },
  {
    path: 'admin',
    loadChildren: () => import('./admin/admin.routes').then((m) => m.ADMIN_ROUTES),
    data: { preload: false },
  },
];
```

## Import path

```ts
import { type PreResolveFn, type RouteWithPreResolver } from '@rx-angular/speculative-link';
```

| Type                   | Description                                                                |
| ---------------------- | -------------------------------------------------------------------------- |
| `PreResolveFn`         | The type of a `preResolve` callback.                                       |
| `RouteWithPreResolver` | A `Route` whose `data` has a `preResolve`, for route configs that need it. |

The `data` of a route is an open record, so `preResolve` needs no type to work.
`satisfies PreResolveFn` types its parameter and checks its shape.

## `preload`

`preload: false` keeps a route out. The preloading strategy doesn't load it,
and its `preResolve` doesn't run. The route still loads on navigation. Only the
value `false` opts out.

The flag counts for the route it is set on. A child route declared in the
same config needs its own `preload: false`. The lazy routes inside a lazy route
with the flag stay unloaded too, until a navigation loads that route, since the
router learns about them then.

To keep routes out by a rule, use
[`shouldSpeculate`](./provide-speculative-link-config.md#shouldspeculate).

## `preResolve`

```ts
type PreResolveFn = (route: { data: Readonly<Data>; params: Params }) => void;
```

| Parameter      | Type             | Description                                                                              |
| -------------- | ---------------- | ---------------------------------------------------------------------------------------- |
| `route.data`   | `Readonly<Data>` | The `data` object of the route, as declared in the route config.                         |
| `route.params` | `Params`         | The route params taken from the URL of the link, like `{ id: '42' }` for `/products/42`. |

- It runs in the injection context of the route, so `inject()` works. It finds
  the `providers` of the route and of its parent routes.
- The return value is ignored. Start the work and keep its result where the
  page finds it, like a service that caches requests.
- It can be declared on any route, lazy or not.

### When it runs

`preResolve` runs when a [`speculativeLink`](./speculative-link.md) whose URL
[matches the route](./speculative-link.md#the-url) enters the viewport. The
call is scheduled for when the browser is idle.

- **Once per link and URL.** A link that leaves the viewport and comes back
  doesn't run it again. A new URL in the input of the link does.
- **Per link.** Two links to the same URL each run it. Make the work
  idempotent.
- **Next to the chunk.** It doesn't wait for the chunk of the route. For a
  route declared inside a lazy chunk, the package learns about the `preResolve`
  when that chunk has loaded. It then runs for the links in the viewport.

It doesn't run:

- for a route with [`preload: false`](#preload), or one
  [`shouldSpeculate`](./provide-speculative-link-config.md#shouldspeculate)
  answers `false` to,
- when the link leaves the viewport before the scheduled call ran, unless
  [`cancelOnViewportExit`](./provide-speculative-link-config.md#cancelonviewportexit)
  is `false`,
- on the server.

### Guards

The guards of the route don't run before `preResolve`. Keep work that needs a
permission out of it.

## Demo

Every route of the demo declares a `preResolve`. Reports and Admin also set
`preload: false`.

<DemoLinks ids={['speculative-link-essentials', 'speculative-link-routes']} />

## See also

- How-to: [Prefetch the data of a route](../how-to/prefetch-route-data.md)
- How-to: [Keep a route out of preloading](../how-to/exclude-routes-from-preloading.md)
- Reference: [`SpeculativeLink`](./speculative-link.md)
- Reference: [`provideSpeculativeLinkConfig`](./provide-speculative-link-config.md)
