# SSR and hydration demo

A server-rendered app that shows how RxAngular's template directives hydrate.

- The pages at the top level cover `rxVirtualView` on a server-rendered page and
  `HydrationTracker`. They run without `provideScheduledHydration()`.
- The pages under `/scheduled` cover `provideScheduledHydration()` from
  `@rx-angular/cdk/ssr`, for `*rxLet`, `*rxIf`, `*rxFor` and
  `rxVirtualView`. The rest of this page is about them.

## Scheduled hydration

Every page renders the same rails of product cards on the server. They differ
in how the browser hydrates them.

`/scheduled/baseline` is plain Angular: the whole page hydrates in one task. On
the other pages the template directives render the rails. The app config, which
the server and the browser share, has `provideScheduledHydration()`: the server
waits for every rail the directives have queued before it sends the page, and
the browser claims them.

| Page                             | What it shows                                                                                                                                                                   |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/scheduled/rx-for`              | A `*rxFor` list. Every rail hydrates as a task. `?strategy=low` and so on changes how they are queued.                                                                          |
| `/scheduled/rx-for-experimental` | The same list with the experimental reconciler.                                                                                                                                 |
| `/scheduled/rx-let`              | A `*rxFor` inside of a `*rxLet`.                                                                                                                                                |
| `/scheduled/rx-if`               | Every rail behind a `*rxIf` of its own.                                                                                                                                         |
| `/scheduled/in-defer`            | The directives inside of a `@defer (hydrate …)` block. `?directive=` picks the directive, `?trigger=` when it hydrates (`immediate`, `late`, `interaction`, `mixed`, `direct`). |
| `/scheduled/virtual-view`        | Every rail is a `rxVirtualView`: claimed first, virtualized once it is out of view.                                                                                             |
| `/scheduled/unprovided`          | The control: the `/scheduled/rx-let` page hydrated without the provider. It is rendered again.                                                                                  |

`?rails=30&products=20` sets the size of the catalog on any page. A rail gets a
green edge once Angular owns it, and the panel in the corner shows the long
tasks of the page load.

## Run it

```bash
yarn nx serve ssr-hydration          # zoneless, the default
yarn nx serve ssr-hydration -c zone  # with zone.js
```

Open a page with a full page load. A page reached through the navigation is
rendered by the browser and has nothing to hydrate.

## End-to-end tests

```bash
yarn nx e2e ssr-hydration                # zoneless and with zone.js, development builds
yarn nx e2e-zone ssr-hydration           # with zone.js only
yarn nx e2e ssr-hydration -c production  # production build
```

They run in CI, zoneless against the dev server and with zone.js against a
build.

A view that failed to hydrate is silent otherwise: Angular deletes the
server-rendered DOM and renders it again without an error. The specs check that
every server-rendered rail is still the same element afterwards, that Angular's
dev-mode counters report no removed server view, that clicks made before
hydration are replayed, and that the page without the provider does lose its DOM.

| Spec                                                          | What it covers                                                                                     |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `scheduled-ssr-render.cy.ts`                                  | The server waits for every scheduled view before it sends the page.                                |
| `scheduled-hydration.cy.ts`                                   | Every directive claims the server-rendered DOM, event replay, navigation, and the control page.    |
| `scheduled-in-defer.cy.ts`                                    | The directives inside of `@defer (hydrate …)` blocks, before and after the application was stable. |
| `ssr-render.cy.ts`, `hydration.cy.ts`, `late-hydration.cy.ts` | The pages at the top level.                                                                        |

A production build has no `ngDevMode` counters. There the specs rely on the
rails being the elements the server sent, which they check in every build.
