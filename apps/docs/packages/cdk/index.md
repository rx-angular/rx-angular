---
id: overview
title: '@rx-angular/cdk'
package: cdk
sidebar_label: 'Overview'
sidebar_position: 0
tags: [cdk, api-reference]
---

# `@rx-angular/cdk`

`@rx-angular/cdk` is a **Component Development Kit**, a helper layer of low-level,
tree-shakable utilities for building ergonomic, high-performance Angular directives,
components, services, and large-scale applications.

The CDK provides the building blocks the rest of RxAngular uses:

- A concurrent, priority-based renderer.
- Immutable array/object update helpers.
- Reactive-input coercion.
- Stream-level notification materialization.
- An app-wide hydration signal.

## When to use it

The CDK is not a journey of its own. It is the **substrate** the RxAngular
directives and state container are built on, and most of its value surfaces where
you meet it: in the **Template** journey (rendering and scheduling) and the
**State** journey (immutable state transformations).

You reach for the CDK directly when you need one of its building blocks.

## Install

```bash
npm install @rx-angular/cdk
```

Requires Angular `>=22.0.0` (RxAngular `^22`). The CDK targets the modern baseline: standalone, `inject()`, signals, and native
control flow (`@if`/`@for`/`@switch`).

## Entry points

The CDK ships as a set of independently importable secondary entry points, so you pull
in only what you use:

| Entry point                           | What it provides                                                                                                                                                                    | Where it surfaces                         |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `@rx-angular/cdk/render-strategies`   | The render-strategy system, the `RxStrategyProvider` and `rxScheduleTask`: concurrent, priority-based scheduling of change detection and of any other work.                         | Template journey (rendering & scheduling) |
| `@rx-angular/cdk/transformations`     | Pure, immutable array/object update helpers (`insert`, `remove`, `update`, `upsert`, `toDictionary`, `patch`, `setProp`, `deleteProp`, `slice`, `toggle`, …).                       | State journey (immutable updates)         |
| `@rx-angular/cdk/coercing`            | Reactive-input coercion: turn Observables or static values into a single Observable input stream.                                                                                   | CDK reference / how-to                    |
| `@rx-angular/cdk/notifications`       | `RxNotification`, `rxMaterialize`, and `toRx*Notification`: stream-level materialization of the reactive context (suspense / next / error / complete).                              | CDK reference                             |
| `@rx-angular/cdk/ssr`                 | `HydrationTracker` / `provideHydrationTracker`: an app-wide "fully hydrated" signal for SSR apps. `provideScheduledHydration`: hydrates the template directives in scheduled tasks. | CDK reference / how-to                    |
| `@rx-angular/cdk/coalescing`          | The `coalesceWith` RxJS operator for coalescing work over a duration selector.                                                                                                      | Legacy · Zone.js shelf                    |
| `@rx-angular/cdk/zone-configurations` | Zone.js flag configuration helpers.                                                                                                                                                 | Legacy · Zone.js shelf                    |
| `@rx-angular/cdk/zone-less/browser`   | Zone-unpatched browser APIs: `cancelAnimationFrame`, `clearInterval`, `clearTimeout`, `Promise`, `requestAnimationFrame`, `setInterval`, `setTimeout`, `unpatchAddEventListener`.   | Zoneless & Zone.js concept                |
| `@rx-angular/cdk/internals/core`      | Low-level internals, including `getZoneUnPatchedApi`.                                                                                                                               | Internals                                 |
| `@rx-angular/cdk/internals/scheduler` | The concurrent scheduler powering the render strategies.                                                                                                                            | Internals                                 |
| `@rx-angular/cdk/template`            | EmbeddedView management primitives underpinning the template directives.                                                                                                            | Internals                                 |

## Demos

<DemoLinks ids={['cdk-transformations', 'cdk-coercing', 'cdk-notifications', 'cdk-strategy-provider', 'cdk-schedule-task', 'strategies-essentials']} />

## Where to go next

- **Render & schedule**: the concurrent, priority-based rendering system.
  [Concurrent strategies reference](./reference/concurrent-strategies.md) and the
  [Concurrent rendering how-to](/docs/packages/template/how-to/concurrent-rendering) in the
  Template journey.
- **Schedule non-urgent work**:
  [`rxScheduleTask` reference](./reference/rx-schedule-task.md) ·
  [How to run non-urgent work without blocking the frame](./how-to/schedule-non-urgent-work.md).
- **Transform state immutably**:
  [Transformation helpers reference](./reference/transformations/index.md) for the pure
  array/object update functions used in the State journey.
- **Coerce reactive inputs**:
  [`coercing` reference](./reference/coercing.md) ·
  [How to coerce reactive inputs](./how-to/coerce-reactive-inputs.md).
- **Materialize a reactive stream**:
  [Notifications reference](./reference/notifications.md).
- **Track SSR hydration**:
  [`HydrationTracker` reference](./reference/hydration-tracker.md) ·
  [How to track app hydration](./how-to/track-app-hydration.md).
- **Hydrate in scheduled tasks**:
  [`provideScheduledHydration` reference](./reference/provide-scheduled-hydration.md) ·
  [How to slice hydration into tasks](/docs/packages/template/how-to/slice-hydration-into-tasks).
- **Concept: [Understanding change detection in Angular](/docs/concepts/change-detection)**,
  the "why" behind render strategies and the scheduling the CDK provides.

:::note Zone.js history

Older CDK material was framed around Zone.js. It covered zone flags, zone-less APIs
and coalescing of zone-triggered change detection. Since Angular v21 change
detection is **zoneless by default** and Zone.js is dropped from the default bundle.
The zone flag and coalescing guides now live on the **Legacy · Zone.js** shelf for
apps still running Zone.js. The zone-less utilities have no page of their own. The
[Zoneless & Zone.js concept](/docs/concepts/zoneless-and-zonejs-change-detection)
explains how they work. Only the bare `@rx-angular/cdk/zone-less` entry point was
**dropped**. The `@rx-angular/cdk/zone-less/browser` sub-entry still ships
for apps that need zone-unpatched browser globals directly. To reach a
zone-unpatched API generically, use `getZoneUnPatchedApi` from
`@rx-angular/cdk/internals/core`.

:::
