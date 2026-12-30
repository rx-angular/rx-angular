---
title: 'How to slice hydration into tasks'
package: template
sidebar_label: 'Slice hydration into tasks'
sidebar_position: 6
tags: [template, guides]
---

# How to slice hydration into tasks

:::info Developer preview

`provideScheduledHydration()` is under developer preview. It won't follow semver.

:::

**Goal.** Keep a server-rendered page responsive while it hydrates. Angular
hydrates everything that is part of the first change detection pass in one go.
On a large page that is one long task, and the page can't respond to input until
it ends. Sliced, each view hydrates as a task of its own on the
[concurrent scheduler](/docs/concepts/concurrent-scheduling), which
yields to the browser in between.

The page looks the same throughout. The server-rendered DOM of a view stays
where it is until the view's turn comes, and Angular then claims it instead of
rendering it again.

## Steps

### 1. Enable hydration

Add `provideScheduledHydration()` next to Angular's own hydration, in the config
the server and the browser share. The server needs it to render every view the
directives have queued before it sends the page, the browser to claim them.

```typescript
// app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideScheduledHydration } from '@rx-angular/cdk/ssr';

export const appConfig: ApplicationConfig = {
  providers: [provideClientHydration(withEventReplay()), provideScheduledHydration()],
};
```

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

A view is hydrated in one piece, so the size of your views is the size of the
tasks. What Angular renders without one of the directives hydrates in the first
pass, as before.

### 3. Order the views with strategies

`*rxLet`, `*rxIf` and `*rxFor` take the strategy from their `strategy` input,
the way they do for every other render. `rxVirtualView` uses its
`contentStrategy`. Without a value it is `normal`, unless you changed it.

```html
<app-rail *rxFor="let rail of rails(); trackBy: 'id'; strategy: 'low'" [rail]="rail" />
```

`userBlocking` suits the few views a visitor can reach first. `low` and `idle`
suit what is below the fold. Don't use `immediate` for a long list: it never
yields, so every item hydrates in the same task.

## Result

Load the page with a full page load in a development build and check two things.

- **Nothing was rendered twice.** Angular discards server-rendered DOM it could
  not claim without an error. In dev mode it counts it: run
  `ngDevMode.dehydratedViewsRemoved` in the console after the page has loaded.
  It must be `0`.
- **The long task is gone.** Record the page load in the Performance panel with
  CPU throttling. The single hydration task is replaced by a row of short ones.

## Things to watch out for

- **Clicks are replayed after the last view.** The application is not stable
  until every queued view has hydrated, and Angular's event replay waits for
  that. See the [trade-offs](/docs/concepts/how-scheduled-hydration-works#trade-offs).
- **Don't change how a view looks when it hydrates.** The browser would repaint
  between the tasks.
- **Don't show a `suspense` template first.** It is not the template the server
  rendered, so the content is rendered again. Have the value ready when the page
  hydrates.
- **Use the `native` strategy in a block that hydrates on interaction.** See
  [Inside of a `@defer` block](/docs/packages/cdk/reference/provide-scheduled-hydration#inside-of-a-defer-block).
- **Mind `@defer` blocks on Angular before 22.1.8.** Earlier versions discard
  every unclaimed server view when a `@defer (hydrate …)` block finishes
  hydrating, queued views included.

## Demo

<DemoLinks ids={['scheduled-hydration']} />

## See also

- Reference: [`provideScheduledHydration`](/docs/packages/cdk/reference/provide-scheduled-hydration)
- How-to: [How to tune rendering with strategies](./tune-rendering-with-strategies.md)
- Concept: [How scheduled hydration works](/docs/concepts/how-scheduled-hydration-works)
- Concept: [Concurrent scheduling & the frame budget](/docs/concepts/concurrent-scheduling)
