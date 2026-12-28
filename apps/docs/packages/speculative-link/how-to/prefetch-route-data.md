---
title: 'How to prefetch the data of a route'
package: speculative-link
sidebar_label: 'Prefetch route data'
sidebar_position: 2
tags: [speculative-link, guides]
---

# How to prefetch the data of a route

## Goal

Start the request a route needs while its link is still on screen, so the page
has its data when the user clicks. This recipe builds on
[Preload the routes of visible links](./preload-routes-of-visible-links.md) and
uses the [`preResolve`](../reference/route-data.md#preresolve) callback of a
route.

## Steps

1. **Give the data a cache.** `preResolve` only starts work. It returns nothing
   to the route, so the page reads the result from a place both can reach, like
   a service. `preResolve` runs once for every link, and several links can
   lead to the same page, so make the request idempotent.

   ```ts title="product.store.ts"
   import { HttpClient } from '@angular/common/http';
   import { inject, Injectable } from '@angular/core';
   import { Observable, shareReplay } from 'rxjs';

   @Injectable({ providedIn: 'root' })
   export class ProductStore {
     private readonly http = inject(HttpClient);
     private readonly cache = new Map<string, Observable<Product>>();

     /** One request per product, whoever asks first. */
     product(id: string): Observable<Product> {
       let product$ = this.cache.get(id);
       if (!product$) {
         product$ = this.http.get<Product>(`/api/products/${id}`).pipe(shareReplay(1));
         this.cache.set(id, product$);
       }
       return product$;
     }

     prefetch(id: string): void {
       this.product(id).subscribe();
     }
   }
   ```

2. **Add `preResolve` to the route.** Put it in the `data` of the route. It
   gets the route params from the link's URL and runs in the injection context
   of the route. `satisfies PreResolveFn` types the callback.

   ```ts title="app.routes.ts"
   import { inject } from '@angular/core';
   import { Routes } from '@angular/router';
   import { PreResolveFn } from '@rx-angular/speculative-link';
   import { ProductStore } from './product.store';

   export const routes: Routes = [
     {
       path: 'products/:id',
       loadComponent: () => import('./product.component').then((m) => m.ProductComponent),
       data: {
         // highlight-start
         preResolve: (({ params }) => {
           inject(ProductStore).prefetch(params['id']);
         }) satisfies PreResolveFn,
         // highlight-end
       },
     },
   ];
   ```

3. **Read the same cache in the page.** The page asks the store as it would
   without a prefetch. When `preResolve` ran first, the answer is there.

   ```ts title="product.component.ts"
   import { Component, inject } from '@angular/core';
   import { toSignal } from '@angular/core/rxjs-interop';
   import { ActivatedRoute } from '@angular/router';
   import { switchMap } from 'rxjs';
   import { ProductStore } from './product.store';

   @Component({
     selector: 'app-product',
     template: `
       @if (product(); as product) {
         <h1>{{ product.name }}</h1>
       }
     `,
   })
   export class ProductComponent {
     private readonly store = inject(ProductStore);
     protected readonly product = toSignal(inject(ActivatedRoute).paramMap.pipe(switchMap((params) => this.store.product(params.get('id')!))));
   }
   ```

4. **Mark the links**, as in
   [Preload the routes of visible links](./preload-routes-of-visible-links.md).

   ```html
   <a [routerLink]="['/products', product.id]" [speculativeLink]="'/products/' + product.id"> {{ product.name }} </a>
   ```

## Result

Load a page with links to the route and watch the Network panel. Once the
links are on screen, the requests of `preResolve` start next to the request for
the chunk of the route, without a click. A click on a link then shows the page
with its data, and no request is made at that moment.

Two things to keep in mind:

- The route guards don't run before `preResolve`. Don't prefetch from it what a
  guard is meant to protect.
- `preResolve` runs once per link and URL, when the link enters the viewport.
  A link the user scrolls past before the browser is idle doesn't run it. See
  [when it runs](../reference/route-data.md#when-it-runs).

## Demo

In the demo, every route has a `preResolve` that loads the data of its page.
The log shows when it runs.

<Demo id="speculative-link-essentials" />

## See also

- Reference: [Route data](../reference/route-data.md)
- Reference: [`SpeculativeLink`](../reference/speculative-link.md)
- Concept: [How speculative link works](/docs/concepts/how-speculative-link-works)
