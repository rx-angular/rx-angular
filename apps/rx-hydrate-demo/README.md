# rxHydrate demo

A server-rendered catalog page that is hydrated in different ways, to see and
to measure what `@rx-angular/template/hydrate` does: `*rxHydrate`, and
`provideChunkedHydration()` for `*rxLet`, `*rxIf`, `*rxFor` and
`rxVirtualView`.

Every page renders the same rails of product cards on the server. They differ
in how the browser hydrates them.

| Page        | What it shows                                                                                 |
| ----------- | --------------------------------------------------------------------------------------------- |
| `/baseline` | Plain Angular. The whole page hydrates in one task.                                           |
| `/sliced`   | Every rail is a `*rxHydrate` boundary. `?strategy=low` and so on changes how they are queued. |
| `/nested`   | Groups of rails are boundaries, and so is each rail inside.                                   |
| `/defer`    | Boundaries with a `@defer (hydrate …)` block inside.                                          |
| `/unheld`   | The control: views created late without holding stability. Angular deletes the server DOM.    |

The app config has `provideChunkedHydration()`, which is what the next pages
are about. Their rails are rendered by the template directives. The provider
works on both sides: the server waits for every rail the directives have
queued before it sends the page, and the browser claims them.

| Page                   | What it shows                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------ |
| `/rx-for`              | A `*rxFor` list. Every rail hydrates as a task. `?strategy=` works here as well.     |
| `/rx-for-experimental` | The same list with the experimental reconciler.                                      |
| `/rx-let`              | A `*rxFor` inside of a `*rxLet`.                                                     |
| `/rx-if`               | Every rail behind a `*rxIf` of its own.                                              |
| `/signals`             | `*rxLet` and `*rxFor` with signals as their source.                                  |
| `/virtual-view`        | Every rail is a `rxVirtualView`: claimed first, virtualized once it is out of view.  |
| `/unprovided`          | The control: the `/rx-let` page hydrated without the provider. It is rendered again. |

`?rails=30&products=20` sets the size of the catalog on any page. A rail gets a
green edge once Angular owns it, and the panel in the corner shows the long
tasks of the page load. `?marker=off` hides the green edge.

## Run it

```bash
yarn nx serve rx-hydrate-demo          # zoneless, the default
yarn nx serve rx-hydrate-demo -c zone  # with zone.js
```

Open a page with a full page load. A page reached through the navigation is
rendered by the browser and has nothing to hydrate.

## Check that hydration works

```bash
yarn nx build rx-hydrate-demo -c development
node apps/rx-hydrate-demo/tools/verify.mjs

yarn nx build rx-hydrate-demo -c zone-development
node apps/rx-hydrate-demo/tools/verify.mjs --dist dist/apps/rx-hydrate-demo-zone-dev
```

`verify.mjs` loads every page in headless Chrome and reads Angular's dev-mode
counters. A boundary that failed to hydrate is silent otherwise: Angular deletes
the server-rendered DOM and renders it again without an error. The script
checks that every server-rendered rail is still the same element afterwards,
that no server view was removed, that clicks made before hydration are
replayed, and that the two control pages do lose their DOM. It also checks that
the server sends a catalog of 80 rails completely: a server that does not wait
for the scheduler sends the first few.

## End-to-end tests

```bash
yarn nx e2e rx-hydrate-demo                # zoneless, development build
yarn nx e2e rx-hydrate-demo -c zone        # with zone.js
yarn nx e2e rx-hydrate-demo -c production  # production build
```

The same checks in Cypress, against the dev server. They run in CI.

| Spec                      | What it covers                                                                                            |
| ------------------------- | --------------------------------------------------------------------------------------------------------- |
| `ssr-render.cy.ts`        | What the server sends for every page, before any script runs.                                             |
| `hydration.cy.ts`         | `*rxHydrate` boundaries: every strategy, nesting, `@defer`, event replay, clicks, navigation.             |
| `chunked-hydration.cy.ts` | `provideChunkedHydration()`: `*rxFor`, `*rxLet`, `*rxIf`, signals, `rxVirtualView`, and the control page. |

A production build has no `ngDevMode` counters. There the specs rely on the
rails being the elements the server sent, which they check in every build.

## Measure it

```bash
yarn nx build rx-hydrate-demo
node apps/rx-hydrate-demo/tools/measure.mjs

yarn nx build rx-hydrate-demo -c zone
node apps/rx-hydrate-demo/tools/measure.mjs --dist dist/apps/rx-hydrate-demo-zone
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

| Variant                | Long tasks | Longest task | Blocking time | Stable after |
| ---------------------- | ---------- | ------------ | ------------- | ------------ |
| baseline               | 2          | 306 ms       | 332 ms        | 1364 ms      |
| rxHydrate immediate    | 4          | 211 ms       | 296 ms        | 1455 ms      |
| rxHydrate userBlocking | 3          | 131 ms       | 144 ms        | 1505 ms      |
| rxHydrate normal       | 2          | 130 ms       | 123 ms        | 1541 ms      |
| rxHydrate low          | 2          | 134 ms       | 125 ms        | 1525 ms      |
| rxHydrate idle         | 2          | 137 ms       | 129 ms        | 1545 ms      |
| rxHydrate nested       | 2          | 138 ms       | 120 ms        | 1523 ms      |
| rxFor normal           | 2          | 116 ms       | 96 ms         | 1423 ms      |
| rxFor idle             | 2          | 120 ms       | 96 ms         | 1465 ms      |
| rxIf normal            | 3          | 114 ms       | 128 ms        | 1538 ms      |
| rxLet with rxFor       | 2          | 119 ms       | 119 ms        | 1435 ms      |

With zone.js:

| Variant                | Long tasks | Longest task | Blocking time | Stable after |
| ---------------------- | ---------- | ------------ | ------------- | ------------ |
| baseline               | 1          | 380 ms       | 330 ms        | 1347 ms      |
| rxHydrate immediate    | 2          | 247 ms       | 290 ms        | 1467 ms      |
| rxHydrate userBlocking | 2          | 144 ms       | 144 ms        | 1494 ms      |
| rxHydrate normal       | 1          | 145 ms       | 95 ms         | 1508 ms      |
| rxHydrate low          | 1          | 147 ms       | 97 ms         | 1502 ms      |
| rxHydrate idle         | 1          | 145 ms       | 95 ms         | 1478 ms      |
| rxHydrate nested       | 1          | 139 ms       | 89 ms         | 1518 ms      |
| rxFor normal           | 1          | 141 ms       | 91 ms         | 1520 ms      |
| rxFor idle             | 1          | 136 ms       | 86 ms         | 1497 ms      |
| rxIf normal            | 1          | 164 ms       | 114 ms        | 1549 ms      |
| rxLet with rxFor       | 1          | 136 ms       | 86 ms         | 1477 ms      |

How to read them:

- The hydration of the rails is about 215 ms of work under this throttling. In
  the baseline it is one task. Sliced, it is a row of tasks of about 10 ms,
  none of them long enough to be reported.
- The long tasks that remain with `*rxHydrate` are the same in every variant:
  the application's script and bootstrap, and the first pass over the page
  that creates the boundaries. No boundary is part of them.
- `immediate` never yields, so all boundaries hydrate in one task. It is here
  to show that the scheduler does the slicing and not the directive alone.
- The `rxFor`, `rxIf` and `rxLet` rows are the same catalog rendered by the
  template directives, with `provideChunkedHydration()`. They slice the page
  the way the boundaries do, with no `*rxHydrate` in the template.
- Hydration ends about a tenth later when it is sliced. The browser gets the
  main thread between the tasks.
- The measurements run with `?marker=off`. With the green edge on
  (`--marker`), the browser repaints the page between the tasks and the sliced
  page is stable later still. A page that changes how a section looks when it
  hydrates pays the same price.
