---
title: 'How speculative link works'
package: _site
sidebar_label: 'How speculative link works'
sidebar_position: 13
tags: [speculative-link]
---

# How speculative link works

In a single-page app, a navigation to a lazy route waits twice. The browser
downloads and runs the chunk of the route, and then the page asks for its data.
Both start at the click, so the user watches them happen.

`@rx-angular/speculative-link` moves both ahead of the click. It treats a link
on screen as a hint of where the user may go next, and loads what that route
needs while the user is still reading the current page.

## The idea

A link in the viewport is a cheap and good prediction. The user can only click
what they see, and most pages show a small part of the app's routes at a time.
Loading the routes behind visible links covers the likely navigations without
loading the whole app, as `PreloadAllModules` does.

The package has two parts that meet in the Angular router:

- the [`SpeculativeLink`](/docs/packages/speculative-link/reference/speculative-link)
  directive, which knows which links are visible and where they lead,
- a preloading strategy, registered with
  [`withSpeculativeLinkPreloading`](/docs/packages/speculative-link/reference/with-speculative-link-preloading),
  which tells the router which lazy routes to load.

## From viewport to click

1. **The link registers.** Each `speculativeLink` parses its URL with the
   router and registers its element with one `IntersectionObserver`, shared by
   the whole app. It also looks up the routes its URL matches that declare a
   [`preResolve`](/docs/packages/speculative-link/reference/route-data#preresolve)
   callback.
2. **The link enters the viewport.** The observer reports it once 10% of it is
   visible. Two things are scheduled with `requestIdleCallback`, so they stay
   out of the way of rendering: one run of the router's preloader for all
   links that entered together, and the `preResolve` callbacks of the link. If
   the link leaves the viewport before the browser gets to them, the callbacks
   are cancelled and the preloader finds no link to load for.
3. **The router asks the strategy.** The preloader walks the route config and
   asks the strategy about every lazy route that hasn't loaded. The strategy
   answers yes when a visible link leads to the route or through it. For a
   link to `/products/42` that is the route `products` and, once that one has
   loaded, the route `products/:id` inside it.
4. **The router loads the chunk.** It calls `loadComponent` or `loadChildren`
   and keeps the result on the route, as it does for a navigation. The chunk
   is downloaded, parsed and ready.
5. **Meanwhile, `preResolve` runs.** It doesn't wait for the chunk. It runs
   once for the link, with the params taken from the link's URL and in the
   injection context of the route, so it can ask a service to fetch the data
   of the page. A route declared inside a lazy chunk is only known when that
   chunk has loaded, so its `preResolve` follows then.
6. **The user clicks.** The router finds the route loaded and activates it at
   once. The page asks for its data and gets the answer that is already there,
   or on its way.

The demo shows these steps for every link in a list. Its chunks and requests
are slowed down, so each step is visible.

<Demo id="speculative-link-essentials" />

## Trade-offs and context

**It's a bet.** Whatever loads for a link the user never clicks is wasted. The
package keeps the bet small. It loads for visible links only, it drops the
work of a link the user scrolls past, and it loads each route once. By default
it loads nothing when the browser has Save-Data turned on or reports a 2G
connection. A route can leave the bet with `preload: false`, and
[`provideSpeculativeLinkConfig`](/docs/packages/speculative-link/reference/provide-speculative-link-config)
changes the rules for the whole app.

**`preResolve` is not a resolver.** A router resolver blocks the navigation and
hands its result to the route. `preResolve` runs before any navigation and its
return value is ignored. It only warms a cache, and the page reads from that
cache as it would without it. This keeps the page correct when the prefetch
never ran, for example after a direct visit.

**Guards are skipped.** Preloading never activates a route, so the route
guards don't run, neither before the chunk loads nor before `preResolve`. A
guard still protects the navigation. It doesn't protect the chunk or the
prefetched data.

**It builds on the router, not on the browser.** The
[Speculation Rules API](https://developer.mozilla.org/en-US/docs/Web/API/Speculation_Rules_API)
lets a browser prefetch or prerender whole documents. A single-page app
navigates without loading a document, so the package applies the same idea one
level down, to route chunks and data. It follows
[quicklink](https://github.com/GoogleChromeLabs/quicklink) and
[ngx-quicklink](https://github.com/mgechev/ngx-quicklink), and adds the data
prefetch.

**What it improves.** Chrome measures the Largest Contentful Paint of
[soft navigations](https://developer.chrome.com/docs/web-platform/soft-navigations-experiment),
the navigations a single-page app makes without a page load. A navigation that
waits for a chunk and for data paints late. A navigation to a preloaded route
paints without that wait.

## See also

- [`@rx-angular/speculative-link` overview](/docs/packages/speculative-link)
- How-to: [Preload the routes of visible links](/docs/packages/speculative-link/how-to/preload-routes-of-visible-links)
- How-to: [Prefetch the data of a route](/docs/packages/speculative-link/how-to/prefetch-route-data)
- Reference: [`SpeculativeLink`](/docs/packages/speculative-link/reference/speculative-link)
- Reference: [`provideSpeculativeLinkConfig`](/docs/packages/speculative-link/reference/provide-speculative-link-config)
- Reference: [Route data](/docs/packages/speculative-link/reference/route-data)

## Referenced by

- [`@rx-angular/speculative-link` overview](/docs/packages/speculative-link)
- [Preload the routes of visible links](/docs/packages/speculative-link/how-to/preload-routes-of-visible-links)
- [Prefetch the data of a route](/docs/packages/speculative-link/how-to/prefetch-route-data)
- [`SpeculativeLink` reference](/docs/packages/speculative-link/reference/speculative-link)
- [`withSpeculativeLinkPreloading` reference](/docs/packages/speculative-link/reference/with-speculative-link-preloading)
- [`provideSpeculativeLinkConfig` reference](/docs/packages/speculative-link/reference/provide-speculative-link-config)
