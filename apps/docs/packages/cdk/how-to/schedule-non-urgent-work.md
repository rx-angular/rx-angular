---
title: 'How to run non-urgent work without blocking the frame'
package: cdk
sidebar_label: 'Schedule non-urgent work'
sidebar_position: 3
tags: [cdk, guides]
---

# How to run non-urgent work without blocking the frame

<Since version="22.1" />

## Goal

Move work the user isn't waiting for, like a backup to `localStorage`, tracking
or preparing data, out of the task that handles the interaction. `rxScheduleTask`
puts it on the queue of the concurrent scheduler, so it runs later, by priority,
and gives way to rendering and input. It assumes
[Concurrent scheduling & the frame budget](/docs/concepts/concurrent-scheduling).

Unlike `setTimeout` or `requestIdleCallback`, the task shares one queue with the
rendering that `rxFor`, `rxLet` and the other concurrent strategy users
schedule. Urgent rendering runs before your `low` work.

## Steps

### 1. Schedule the work

Keep what the user sees in the current task. Wrap the rest in `rxScheduleTask`.

```ts
import { Injectable, signal } from '@angular/core';
import { rxScheduleTask } from '@rx-angular/cdk/render-strategies';

@Injectable({ providedIn: 'root' })
export class DraftStore {
  readonly draft = signal('');

  update(text: string) {
    // the UI state changes right away
    this.draft.set(text);
    // the backup can wait
    rxScheduleTask(() => localStorage.setItem('draft', text));
  }
}
```

### 2. Pick a strategy by urgency

Without a `strategy`, the task runs at `normal`. Pass a lower one for work
nobody is looking at.

| The work                                          | Strategy       |
| ------------------------------------------------- | -------------- |
| Has to follow the interaction, and is small       | `userBlocking` |
| Is visible to the user, and may take a few frames | `normal`       |
| Isn't what the user is interacting with           | `low`          |
| Runs in the background, whenever there is time    | `idle`         |

```ts
rxScheduleTask(() => localStorage.setItem('draft', text), { strategy: 'idle' });
```

### 3. Replace pending work with a delay and a cancel

`rxScheduleTask` returns a function that cancels the task. Together with a
`delay`, it turns a write per keystroke into one write after the user paused.

```ts
import { Injectable, signal } from '@angular/core';
import { rxScheduleTask } from '@rx-angular/cdk/render-strategies';

@Injectable({ providedIn: 'root' })
export class DraftStore {
  readonly draft = signal('');
  private cancelBackup?: () => void;

  update(text: string) {
    this.draft.set(text);

    // a newer draft replaces the pending backup
    this.cancelBackup?.();
    this.cancelBackup = rxScheduleTask(() => localStorage.setItem('draft', text), { strategy: 'idle', delay: 300 });
  }
}
```

### 4. Cancel the work of a destroyed component

A task outlives the component that scheduled it. Cancel it when the component is
destroyed.

```ts
import { Component, DestroyRef, inject } from '@angular/core';
import { rxScheduleTask } from '@rx-angular/cdk/render-strategies';

@Component({
  selector: 'app-search-results',
  template: `<!-- … -->`,
})
export class SearchResultsComponent {
  constructor() {
    const cancel = rxScheduleTask(() => this.prefetchNextPage(), { strategy: 'low' });
    inject(DestroyRef).onDestroy(cancel);
  }

  private prefetchNextPage() {
    /* … */
  }
}
```

### 5. Split long work into several tasks

The scheduler yields to the browser between tasks, not inside one. A single task
that takes 200 ms still blocks for 200 ms. Schedule one task per unit of work.

```ts
import { rxScheduleTask } from '@rx-angular/cdk/render-strategies';

export function indexDocuments(docs: Doc[], index: (doc: Doc) => void): () => void {
  // one task per document: the browser can paint and handle input in between
  const cancels = docs.map((doc) => rxScheduleTask(() => index(doc), { strategy: 'low' }));
  return () => cancels.forEach((cancel) => cancel());
}
```

## Result

The interaction is handled in a short task of its own, and the scheduled work
shows up in later tasks. Record the interaction in the Performance panel of the
browser DevTools to check: the long task is gone, and frames are painted between
the tasks that run your work.

Work that changes a signal updates the views that read it. Work that changes
other state doesn't trigger change detection.

## Demo

<Demo id="cdk-schedule-task" />

Work split into tasks, compared by strategy:

<DemoLinks ids={['cdk-strategy-provider']} />

## See also

- Reference: [`rxScheduleTask`](../reference/rx-schedule-task.md)
- Reference: [Concurrent strategies](../reference/concurrent-strategies.md)
- Reference: [`RxStrategyProvider`](../reference/rx-strategy-provider.md), to schedule with an Observable, a custom strategy or a coalescing scope
- Concept: [Concurrent scheduling & the frame budget](/docs/concepts/concurrent-scheduling)
