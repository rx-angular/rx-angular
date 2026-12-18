---
title: 'Custom render strategies'
package: cdk
sidebar_label: 'Custom strategies'
sidebar_position: 2
tags: [cdk, migration]
---

import LegacyGuard from '@site/src/components/LegacyGuard';

# Custom render strategies

<LegacyGuard audience="apps still running Zone.js">

Authoring a custom render strategy means writing your own change-detection
render method and scheduling behaviour, a niche that mattered when Angular's
change detection ran globally through Zone.js. Since Angular v21 change detection
is zoneless by default and signals re-render only what changed, so hand-rolled
strategies are rarely needed. For the built-in sets, prefer the
[native and concurrent strategies](../reference/concurrent-strategies.md); reach
for a custom strategy only for the audience named above. See
[Zoneless & how Zone.js affected change detection](/docs/concepts/zoneless-and-zonejs-change-detection).

</LegacyGuard>

A custom strategy is a `RxStrategyCredentials` object registered through
`provideRxRenderStrategies({ customStrategies })`. It defines a **render method**
(`work`) and a **scheduling behaviour** (`behavior`). For why the strategy system
exists at all, and how vanilla change detection over-renders, see
[Understanding change detection in Angular](/docs/concepts/change-detection).

## Import path

```ts
import { provideRxRenderStrategies } from '@rx-angular/cdk/render-strategies';
```

## The types you implement

```ts
export type RxRenderWork = <T = unknown>(cdRef: ChangeDetectorRef, scope?: coalescingObj, notification?: RxNotification<T>) => void;

export type RxRenderBehavior = <T = unknown>(params: { work: () => any; scope?: coalescingObj; ngZone?: NgZone; pendingTasks?: PendingTasks }) => (o: Observable<T>) => Observable<T>;

export interface RxStrategyCredentials<S = string> {
  name: S;
  work: RxRenderWork;
  behavior: RxRenderBehavior;
}

export type RxCustomStrategyCredentials<T extends string> = Record<T, RxStrategyCredentials>;

export type RxNativeStrategyNames = 'native' | 'local' | 'noop';
export type RxConcurrentStrategyNames = 'immediate' | 'userBlocking' | 'normal' | 'low' | 'idle';
export type RxDefaultStrategyNames = RxNativeStrategyNames | RxConcurrentStrategyNames;

export type RxStrategyNames<T extends string = string> = RxDefaultStrategyNames | T;
export type RxStrategies<T extends string> = RxCustomStrategyCredentials<RxStrategyNames<T>>;
```

Two shapes are easy to get wrong:

- **`behavior` takes a single params object**, not positional arguments. Its
  parameter is `{ work, scope?, ngZone?, pendingTasks? }`; a `RxRenderBehavior` returns an
  operator that pipes the source through your scheduling of `work()`.
- **`RxStrategyNames<T>` is generic-defaulted** as `RxStrategyNames<T extends string = string>`.
  The built-in native names are exactly `native | local | noop`; there is **no**
  `global` native strategy.

## Configuration type

```ts
export interface RxRenderStrategiesConfig<T extends string> {
  primaryStrategy?: RxStrategyNames<T>;
  customStrategies?: RxCustomStrategyCredentials<T>;
  patchZone?: boolean;
  /** @deprecated dropped soon; not required with signal-based view & content queries */
  parent?: boolean;
}
```

`RxRenderStrategiesConfig` also carries a `parent?` flag (deprecated; it is no
longer required with signal-based view and content queries).

## Registering a custom strategy

```ts
import { provideRxRenderStrategies } from '@rx-angular/cdk/render-strategies';
import { asapScheduler } from 'rxjs';
import { delay, tap } from 'rxjs/operators';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRxRenderStrategies({
      primaryStrategy: 'asap',
      customStrategies: {
        asap: {
          name: 'asap',
          work: (cdRef) => cdRef.detectChanges(),
          behavior:
            ({ work }) =>
            (o$) =>
              o$.pipe(
                delay(0, asapScheduler),
                tap(() => work()),
              ),
        },
      },
    }),
  ],
};
```

## Keeping the app unstable until the work ran

`RxStrategyProvider` passes the [`PendingTasks`](https://angular.dev/api/core/PendingTasks)
of the application to every `behavior` as `pendingTasks`. The built-in concurrent
strategies and `local` hold a task while their work is queued, so hydration,
server-side rendering and `whenStable()` wait for it.

A custom strategy that builds on a built-in one takes part by passing the params
on as a whole instead of picking single properties:

```ts
import { RX_CONCURRENT_STRATEGIES } from '@rx-angular/cdk/render-strategies';

const delayed: RxStrategyCredentials = {
  name: 'delayed',
  work: (cdRef) => cdRef.detectChanges(),
  behavior: (params) => (o$) => o$.pipe(delay(200), RX_CONCURRENT_STRATEGIES.normal.behavior(params)),
};
```

A strategy with its own scheduling holds the task itself. Angular does not notice
the timer below when it runs outside of the zone, the task tells it about it:

```ts
const timer: RxStrategyCredentials = {
  name: 'timer',
  work: (cdRef) => cdRef.detectChanges(),
  behavior:
    ({ work, pendingTasks }) =>
    (o$) =>
      o$.pipe(
        switchMap(
          (v) =>
            new Observable((subscriber) => {
              const done = pendingTasks?.add();
              const id = setTimeout(() => {
                work();
                subscriber.next(v);
                done?.();
              }, 100);
              return () => {
                clearTimeout(id);
                done?.();
              };
            }),
        ),
      ),
};
```

Release the task on every path, also when the work is canceled: a task that is
never released keeps the app from ever getting stable.

## See also

- Reference: [Concurrent strategies](../reference/concurrent-strategies.md)
- Reference: [`RxStrategyProvider`](../reference/rx-strategy-provider.md)
- Concept: [Understanding change detection in Angular](/docs/concepts/change-detection)
- Concept: [Zoneless & how Zone.js affected change detection](/docs/concepts/zoneless-and-zonejs-change-detection)
