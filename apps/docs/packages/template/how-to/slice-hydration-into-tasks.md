---
title: 'How to slice hydration into tasks'
package: template
sidebar_label: 'Slice hydration into tasks'
sidebar_position: 6
tags: [template, guides]
---

# How to slice hydration into tasks

:::info Developer preview

`RxHydrate` and `provideChunkedHydration()` are under developer preview. They
won't follow semver.

:::

**Goal.** Keep a server-rendered page responsive while it hydrates. Angular
hydrates everything that is part of the first change detection pass in one go.
On a large page that is one long task, and the page can't respond to input until
it ends. Sliced, each section hydrates as a task of its own on the
[concurrent scheduler](/docs/concepts/concurrent-scheduling), which
yields to the browser in between.

There are two ways to slice a page, and they work together:

- `provideChunkedHydration()` makes `*rxLet`, `*rxIf`, `*rxFor` and
  `rxVirtualView` hydrate what the server rendered, each view as a task.
- `*rxHydrate` turns any other part of a template into a task.

The page looks the same throughout. The server-rendered DOM of a section stays
where it is until the section's turn comes, and Angular then claims it instead
of rendering it again.

## Steps

### 1. Enable hydration

Both ways need Angular's hydration. Add `provideChunkedHydration()` next to it,
in the config the server and the browser share. The server needs it to render
every view the directives have queued before it sends the page, the browser to
claim them.

```typescript
// app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideChunkedHydration } from '@rx-angular/template/hydrate';

export const appConfig: ApplicationConfig = {
  providers: [provideClientHydration(withEventReplay()), provideChunkedHydration()],
};
```

`*rxHydrate` works without the provider. The other directives need it: without
it they render a server-rendered page again, and a zoneless server sends a
list before all of its items are rendered.

### 2. Let the directives hydrate

With the provider, a template that is rendered by `*rxLet`, `*rxIf` or `*rxFor`
needs no change. Every view the directive creates claims its server-rendered
DOM as a task on the directive's strategy. A list hydrates one item at a time.

```typescript
import { Component, input } from '@angular/core';
import { RxFor } from '@rx-angular/template/for';

@Component({
  selector: 'app-catalog',
  imports: [RxFor, RailComponent],
  template: ` <app-rail *rxFor="let rail of rails(); trackBy: 'id'" [rail]="rail" /> `,
})
export class CatalogComponent {
  readonly rails = input.required<Rail[]>();
}
```

The value has to be there when the page hydrates. A directive claims
server-rendered DOM with the value it has when it is created, or with one that
arrives while the application is not stable yet. A value that arrives later is
rendered anew.

### 3. Mark the other boundaries

Put `*rxHydrate` on the sections of the page that no directive renders. A
section is hydrated in one piece, so the size of your boundaries is the size of
the tasks. Sections of a page, rows of a list or cards of a dashboard are good
candidates.

```typescript
import { Component, input } from '@angular/core';
import { RxHydrate } from '@rx-angular/template/hydrate';

@Component({
  selector: 'app-home',
  imports: [RxHydrate, HeroComponent, RailComponent, FooterComponent],
  template: `
    <app-hero *rxHydrate />
    @for (rail of rails(); track rail.id) {
      <app-rail *rxHydrate [rail]="rail" />
    }
    <app-footer *rxHydrate />
  `,
})
export class HomeComponent {
  readonly rails = input.required<Rail[]>();
}
```

Boundaries can be nested. An inner boundary is queued when the outer one
hydrates.

### 4. Order them with strategies

Without a value, a boundary uses the primary strategy, which is `normal` unless
you changed it. Pass a strategy to move a boundary forward or back in the queue.

```html
<app-hero *rxHydrate="'userBlocking'" />
<app-rail *rxHydrate [rail]="rail" />
<app-footer *rxHydrate="'idle'" />
```

`userBlocking` suits the few sections a visitor can reach first. `low` and
`idle` suit what is below the fold. Don't use `immediate` for boundaries: it
never yields, so every boundary with it hydrates in the same task.

`*rxLet`, `*rxIf` and `*rxFor` take the strategy from their own `strategy`
input, the way they do for every other render.

```html
<app-rail *rxFor="let rail of rails(); trackBy: 'id'; strategy: 'low'" [rail]="rail" />
```

### 5. React to a hydrated boundary

`renderCallback` takes an observer that is notified once the boundary has
hydrated.

```typescript
@Component({
  selector: 'app-footer-slot',
  imports: [RxHydrate, FooterComponent],
  template: ` <app-footer *rxHydrate="'idle'; renderCallback: footerHydrated" /> `,
})
export class FooterSlotComponent {
  readonly footerHydrated = {
    next: () => performance.mark('footer-hydrated'),
  };
}
```

## Result

Load the page with a full page load in a development build and check two things.

- **Nothing was rendered twice.** Angular discards server-rendered DOM it could
  not claim without an error. In dev mode it counts it: run
  `ngDevMode.dehydratedViewsRemoved` in the console after the page has loaded.
  It must be `0`.
- **The long task is gone.** Record the page load in the Performance panel with
  CPU throttling. The single hydration task is replaced by a row of short ones.

## What it costs

- **Stability waits for the last boundary.** The directives keep the
  application unstable until every boundary has hydrated. That is what stops
  Angular from discarding the server-rendered DOM. Everything that waits for
  stability waits with it.
- **Event replay waits too.** Angular replays the clicks a visitor made before
  hydration once the application is stable. A click on a section that has
  hydrated already is still replayed only after the last boundary.
- **Hydration takes a little longer overall.** The time between the tasks
  belongs to the browser. Don't change how a section looks when it hydrates:
  the browser would repaint between the tasks.
- **A boundary is not split.** One very large boundary is still one long task.
  Nest boundaries to split it.

## Things to avoid

- **Don't render anything else in a boundary's place.** A boundary has no
  placeholder. The first view its container gets must be the one the server
  rendered.
- **Don't wrap what differs between server and browser.** A boundary whose
  server-rendered DOM doesn't match is rendered again, as with any hydration
  mismatch.
- **Don't show a `suspense` template first.** When the server rendered the
  value and the browser starts with the `suspense` template, the two don't
  match and the template is rendered again. Have the value ready when the page
  hydrates.
- **Don't expect `*rxVirtualFor` to hydrate.** It renders the items its
  viewport has room for, which the server cannot measure.
- **Mind `@defer` blocks on Angular before 22.1.8.** Earlier versions discard
  every unclaimed server view when a `@defer (hydrate …)` block finishes
  hydrating, queued boundaries included. From 22.1.8 on, both work on the same
  page and a `@defer` block can live inside a boundary.

## See also

- Reference: [`RxHydrate`](../reference/rx-hydrate.md)
- Reference: [`provideChunkedHydration`](../reference/provide-chunked-hydration.md)
- How-to: [How to tune rendering with strategies](./tune-rendering-with-strategies.md)
- Concept: [How chunked hydration works](/docs/concepts/how-chunked-hydration-works)
- Concept: [Concurrent scheduling & the frame budget](/docs/concepts/concurrent-scheduling)
