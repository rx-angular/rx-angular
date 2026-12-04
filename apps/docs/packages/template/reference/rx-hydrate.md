---
title: 'RxHydrate'
package: template
sidebar_label: 'RxHydrate'
sidebar_position: 8
tags: [template, api-reference]
---

# RxHydrate

<Since version="22.1" />

:::info Developer preview

This feature is under developer preview. It won't follow semver.

:::

`RxHydrate` is a structural directive that turns its template into a hydration
boundary. Angular leaves the boundary out of the first change detection pass and
keeps its server-rendered DOM in place. The directive queues the hydration of
the boundary with a render strategy, so each boundary hydrates as a task of its
own.

The directive needs no setup. To have `*rxLet`, `*rxIf`, `*rxFor` and
`rxVirtualView` hydrate in tasks as well, see
[`provideChunkedHydration`](./provide-chunked-hydration.md).

> **Why this matters:** see [How chunked hydration works](/docs/concepts/how-chunked-hydration-works).
>
> **Task:** see [How to slice hydration into tasks](../how-to/slice-hydration-into-tasks.md).

## Import

```typescript
import { RxHydrate } from '@rx-angular/template/hydrate';
```

## Inputs

| Input            | Type                                             | Default                     | Description                                                                                                                                                                |
| ---------------- | ------------------------------------------------ | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rxHydrate`      | `RxStrategyNames \| Observable<RxStrategyNames>` | the primary strategy        | The render strategy the boundary is hydrated with. A strategy that arrives before the boundary has hydrated replaces the queued one.                                       |
| `renderCallback` | `NextObserver<void>`                             | —                           | Notified once the boundary is rendered. In the browser that is when its server-rendered DOM has been claimed.                                                              |
| `parent`         | `boolean`                                        | config `parent` (`false`)   | Change detects the component that declares the boundary after the boundary has hydrated. Needed when that component queries the boundary's content with decorator queries. |
| `patchZone`      | `boolean`                                        | config `patchZone` (`true`) | Hydrates the boundary inside of `NgZone`. Zone.js-only concern.                                                                                                            |

The strategy is the directive's own value because it has no other value to
bind. The remaining inputs follow it as keys:

```html
<app-rail *rxHydrate="'low'; renderCallback: railHydrated$; parent: true" />
```

## Outputs

| Output     | Type   | Description                                                                              |
| ---------- | ------ | ---------------------------------------------------------------------------------------- |
| `rendered` | `void` | Emits once the boundary is rendered. Bind it on the `<ng-template rxHydrate>` long form. |

## Minimal example

```typescript
import { Component } from '@angular/core';
import { RxHydrate } from '@rx-angular/template/hydrate';

@Component({
  selector: 'app-home',
  imports: [RxHydrate, HeroComponent, FooterComponent],
  template: `
    <app-hero *rxHydrate />
    <app-footer *rxHydrate="'idle'" />
  `,
})
export class HomeComponent {}
```

## When a boundary is queued

A boundary is queued only while there is server-rendered DOM for it to claim.

| Situation                                                                 | What the directive does                                 |
| ------------------------------------------------------------------------- | ------------------------------------------------------- |
| On the server                                                             | Renders the template with the view that declares it.    |
| In the browser, in a view that is being hydrated                          | Queues the boundary and keeps the application unstable. |
| In a view the client created: a route reached by navigation, a new branch | Renders the template with the view that declares it.    |
| After the application was stable for the first time                       | Renders the template with the view that declares it.    |
| In an application that was not server-rendered                            | Renders the template with the view that declares it.    |

While a boundary is queued the application is not stable. It becomes stable
after the last boundary has hydrated, was destroyed, or failed. An error thrown
by the boundary's template is passed to the `ErrorHandler`.

## Strategies

| Strategy       | Effect on the boundary                                                                                           |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| `immediate`    | Hydrates in the scheduler's next task. Boundaries with this strategy are never split across tasks.               |
| `userBlocking` | Split across tasks for 250 ms after it was queued, then hydrated without yielding.                               |
| `normal`       | Split across tasks for 5 s after it was queued. The default primary strategy.                                    |
| `low`          | Split across tasks for 10 s after it was queued.                                                                 |
| `idle`         | Always split across tasks. Hydrates after every boundary with a more urgent strategy.                            |
| `native`       | Hydrates right away, in the first change detection pass.                                                         |
| `local`        | Hydrates in the next animation frame. A background tab has none, so the application stays unstable while hidden. |
| `noop`         | Does not schedule. The boundary hydrates right away.                                                             |

An unknown strategy name falls back to the primary strategy.

## See also

- How-to: [How to slice hydration into tasks](../how-to/slice-hydration-into-tasks.md)
- How-to: [How to tune rendering with strategies](../how-to/tune-rendering-with-strategies.md)
- Reference: [`provideChunkedHydration`](./provide-chunked-hydration.md)
- Reference: [Concurrent strategies](/docs/packages/cdk/reference/concurrent-strategies)
- Concept: [How chunked hydration works](/docs/concepts/how-chunked-hydration-works)
- Concept: [Concurrent scheduling & the frame budget](/docs/concepts/concurrent-scheduling)
