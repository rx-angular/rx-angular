# SSR and hydration demo

A server-rendered app that shows how RxAngular's template directives hydrate.

- The pages at the top level cover `rxVirtualView` on a server-rendered page and
  `HydrationTracker`. They run without `provideChunkedHydration()`.
- The pages under `/chunked` cover `provideChunkedHydration()` from
  `@rx-angular/template/hydrate`, for `*rxLet`, `*rxIf`, `*rxFor` and
  `rxVirtualView`. The rest of this page is about them.

## Chunked hydration

Every page renders the same rails of product cards on the server. They differ
in how the browser hydrates them.

| Page                | What it shows                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------ |
| `/chunked/baseline` | Plain Angular. The whole page hydrates in one task.                                        |
| `/chunked/unheld`   | The control: views created late without holding stability. Angular deletes the server DOM. |

The `/chunked` route has `provideChunkedHydration()`, which is what the next
pages are about. Their rails are rendered by the template directives. The provider
works on both sides: the server waits for every rail the directives have
queued before it sends the page, and the browser claims them.

| Page                           | What it shows                                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `/chunked/rx-for`              | A `*rxFor` list. Every rail hydrates as a task. `?strategy=low` and so on changes how they are queued.                         |
| `/chunked/rx-for-experimental` | The same list with the experimental reconciler.                                                                                |
| `/chunked/rx-let`              | A `*rxFor` inside of a `*rxLet`.                                                                                               |
| `/chunked/rx-if`               | Every rail behind a `*rxIf` of its own.                                                                                        |
| `/chunked/signals`             | `*rxLet` and `*rxFor` with signals as their source.                                                                            |
| `/chunked/defer`               | A `*rxFor` with a `@defer (hydrate …)` block in every item.                                                                    |
| `/chunked/in-defer`            | The directives inside of a `@defer (hydrate …)` block. `?directive=` picks the directive, `?trigger=` when the block hydrates. |
| `/chunked/virtual-view`        | Every rail is a `rxVirtualView`: claimed first, virtualized once it is out of view.                                            |
| `/chunked/unprovided`          | The control: the `/chunked/rx-let` page hydrated without the provider. It is rendered again.                                   |

`?rails=30&products=20` sets the size of the catalog on any page. A rail gets a
green edge once Angular owns it, and the panel in the corner shows the long
tasks of the page load. `?marker=off` hides the green edge.

## Run it

```bash
yarn nx serve ssr-hydration          # zoneless, the default
yarn nx serve ssr-hydration -c zone  # with zone.js
```

Open a page with a full page load. A page reached through the navigation is
rendered by the browser and has nothing to hydrate.

## Check that hydration works

```bash
yarn nx build ssr-hydration -c development
node apps/ssr-hydration/tools/verify.mjs

yarn nx build ssr-hydration -c zone-development
node apps/ssr-hydration/tools/verify.mjs --dist dist/apps/ssr-hydration-zone-dev
```

`verify.mjs` loads every page in headless Chrome and reads Angular's dev-mode
counters. A view that failed to hydrate is silent otherwise: Angular deletes
the server-rendered DOM and renders it again without an error. The script
checks that every server-rendered rail is still the same element afterwards,
that no server view was removed, that clicks made before hydration are
replayed, and that the two control pages do lose their DOM. It also checks that
the server sends a catalog of 80 rails completely: a server that does not wait
for the scheduler sends the first few.

## End-to-end tests

```bash
yarn nx e2e ssr-hydration                # zoneless and with zone.js, development builds
yarn nx e2e-zone ssr-hydration           # with zone.js only
yarn nx e2e ssr-hydration -c production  # production build
```

The same checks in Cypress. They run in CI, zoneless against the dev server and
with zone.js against a build.

| Spec                                                          | What it covers                                                                                                                   |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `chunked-ssr-render.cy.ts`                                    | What the server sends for every page, before any script runs.                                                                    |
| `chunked-hydration.cy.ts`                                     | `provideChunkedHydration()` with every directive, strategies, `@defer`, event replay, clicks, navigation, and the control pages. |
| `chunked-in-defer.cy.ts`                                      | The directives inside of `@defer (hydrate …)` blocks, before and after the application was stable.                               |
| `ssr-render.cy.ts`, `hydration.cy.ts`, `late-hydration.cy.ts` | The pages at the top level.                                                                                                      |

A production build has no `ngDevMode` counters. There the specs rely on the
rails being the elements the server sent, which they check in every build.

## Measure it

```bash
yarn nx build ssr-hydration
node apps/ssr-hydration/tools/measure.mjs

yarn nx build ssr-hydration -c zone
node apps/ssr-hydration/tools/measure.mjs --dist dist/apps/ssr-hydration-zone
```

`measure.mjs` loads each variant in headless Chrome with CPU throttling and
reports the median over the runs. Options: `--runs`, `--cpu`, `--rails`,
`--products`, `--marker`, `--json <file>`.

- **Longest task** and **blocking time** (the part of every long task beyond
  50 ms, summed) say how long the page could not respond to input.
- **Stable after** is when the application was stable for the first time, which
  is when hydration is over and Angular replays recorded events.

### Results

80 rails of 30 products (2400 cards), 6x CPU throttling, median of 15 runs,
Chrome 158 on an Apple M4 Max.

Zoneless:

| Variant          | Long tasks | Longest task | Blocking time | Stable after |
| ---------------- | ---------- | ------------ | ------------- | ------------ |
| baseline         | 2          | 304 ms       | 331 ms        | 1359 ms      |
| rxFor normal     | 2          | 128 ms       | 105 ms        | 1473 ms      |
| rxFor idle       | 2          | 130 ms       | 108 ms        | 1476 ms      |
| rxIf normal      | 2          | 127 ms       | 144 ms        | 1529 ms      |
| rxLet with rxFor | 2          | 129 ms       | 103 ms        | 1478 ms      |

With zone.js:

| Variant          | Long tasks | Longest task | Blocking time | Stable after |
| ---------------- | ---------- | ------------ | ------------- | ------------ |
| baseline         | 1          | 390 ms       | 340 ms        | 1410 ms      |
| rxFor normal     | 1          | 147 ms       | 97 ms         | 1547 ms      |
| rxFor idle       | 1          | 148 ms       | 98 ms         | 1560 ms      |
| rxIf normal      | 1          | 174 ms       | 124 ms        | 1600 ms      |
| rxLet with rxFor | 1          | 141 ms       | 91 ms         | 1544 ms      |

How to read them:

- The hydration of the rails is about 215 ms of work under this throttling. In
  the baseline it is one task. Sliced, it is a row of tasks of about 10 ms,
  none of them long enough to be reported.
- The long tasks that remain are the same in every sliced variant: the
  application's script and bootstrap, and the first pass over the page that
  creates the directives. No rail is part of them.
- Hydration ends about a tenth later when it is sliced. The browser gets the
  main thread between the tasks.
- The measurements run with `?marker=off`. With the green edge on
  (`--marker`), the browser repaints the page between the tasks and the sliced
  page is stable later still. A page that changes how a section looks when it
  hydrates pays the same price.
