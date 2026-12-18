---
title: 'rxScheduleTask'
package: cdk
sidebar_label: 'rxScheduleTask'
sidebar_position: 7
tags: [cdk, api-reference]
---

# `rxScheduleTask`

<Since version="22.1" />

`rxScheduleTask` schedules a function on the concurrent scheduler, with the
priority of a [concurrent strategy](./concurrent-strategies.md). The function
runs in a later task, on the same queue as the rendering the concurrent
strategies schedule. It returns a function that cancels the task.

> **Why it matters:** see [Concurrent scheduling & the frame budget](/docs/concepts/concurrent-scheduling).

## Signature

```ts
function rxScheduleTask(work: () => void, options?: RxScheduleTaskOptions): () => void;

interface RxScheduleTaskOptions {
  strategy?: RxConcurrentStrategyNames;
  delay?: number;
  ngZone?: NgZone;
}

type RxConcurrentStrategyNames = 'immediate' | 'userBlocking' | 'normal' | 'low' | 'idle';
```

## Parameters

| Name      | Type                    | Default | Description                                                                          |
| --------- | ----------------------- | ------- | ------------------------------------------------------------------------------------ |
| `work`    | `() => void`            | —       | The function to schedule. It's called without arguments. Its return value is unused. |
| `options` | `RxScheduleTaskOptions` | `{}`    | The strategy, a delay and the zone to run in. See [Options](#options).               |

### Options

| Name       | Type                        | Default    | Description                                                                                                                       |
| ---------- | --------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `strategy` | `RxConcurrentStrategyNames` | `'normal'` | The [concurrent strategy](./concurrent-strategies.md) that sets the priority and the deadline of the task.                        |
| `delay`    | `number`                    | none       | Milliseconds to wait before the task is queued. The deadline of the strategy counts from the end of the delay.                    |
| `ngZone`   | `NgZone`                    | none       | Runs the work inside the given zone. Only apps still running Zone.js need it. Without it, the work runs outside the Angular zone. |

## Returns

`() => void`, a function that cancels the task. A canceled task never runs its
work. Calling it after the work ran does nothing.

## Behavior

- **Order.** Tasks run by the priority of their strategy, from `immediate` to
  `idle`. Tasks of the same strategy run in the order they were scheduled.
- **Frame budget.** The scheduler runs tasks until the frame budget is used up,
  then yields to the browser and continues in the next task.
- **Deadline.** A task that waited longer than the render deadline of its
  strategy runs even when the frame budget is used up. `idle` has no deadline.
- **One call, one task.** The scheduler yields between tasks, not inside one.
  Work that takes long still blocks the main thread. Split it into several
  calls.
- **Strategies.** Only the five concurrent strategies are accepted. For a custom
  strategy, `native` or `local`, use
  [`RxStrategyProvider`](./rx-strategy-provider.md).
- **Errors.** An error thrown by the work isn't caught. Handle it inside the
  work.

## Import path

```ts
import { rxScheduleTask, type RxScheduleTaskOptions } from '@rx-angular/cdk/render-strategies';
```

## Minimal example

```ts
import { Injectable, signal } from '@angular/core';
import { rxScheduleTask } from '@rx-angular/cdk/render-strategies';

@Injectable({ providedIn: 'root' })
export class DraftStore {
  readonly draft = signal('');
  private cancelBackup?: () => void;

  update(text: string) {
    this.draft.set(text);

    this.cancelBackup?.();
    this.cancelBackup = rxScheduleTask(() => localStorage.setItem('draft', text), { strategy: 'idle', delay: 300 });
  }
}
```

## Demo

<Demo id="cdk-schedule-task" />

The same scheduler, through `RxStrategyProvider`:

<DemoLinks ids={['cdk-strategy-provider']} />

## See also

- How-to: [Run non-urgent work without blocking the frame](../how-to/schedule-non-urgent-work.md)
- Reference: [Concurrent strategies](./concurrent-strategies.md)
- Reference: [`RxStrategyProvider`](./rx-strategy-provider.md)
- Concept: [Concurrent scheduling & the frame budget](/docs/concepts/concurrent-scheduling)
