---
title: 'How to render heavy UI work without blocking the frame'
package: template
sidebar_label: 'Concurrent rendering'
sidebar_position: 1
tags: [template, cdk, guides]
---

# How to render heavy UI work without blocking the frame

**Goal.** Schedule expensive rendering and background work so the browser's UI
thread stays responsive: chunk the work across frames against a real frame
budget, and order competing pieces of work by priority. This is the one thing
Angular's native change detection and control flow cannot do: they can tell you
_what_ to render, but not _how long_ a re-render is allowed to run before it
should pause and let the user interact ([angular#43168](https://github.com/angular/angular/issues/43168)).

Reach for this when a large list, an expensive component tree, or a burst of
background work makes clicks, scrolls, or animations stutter. If a template
needs a plain toggle or a plain loop, native `@if`/`@for` already cover it; the
concurrent strategies earn their place only when the rendering is heavy enough to
drop frames.

For the mental model behind frame budgets, priorities, and render deadlines, read
[Concurrent scheduling & the frame budget](/docs/concepts/concurrent-scheduling)
first. For the exact strategy names, priorities, and deadlines, see the
[concurrent strategies reference](/docs/packages/cdk/reference/concurrent-strategies).

## Schedule one-off work with `RxStrategyProvider`

[`RxStrategyProvider.schedule()`](/docs/packages/cdk/reference/rx-strategy-provider) runs a callback under a chosen priority and
returns an `Observable`; subscribe to run it. Pick the priority from how urgent
the work is to the user (see the [reference](/docs/packages/cdk/reference/concurrent-strategies)
for the full table):

- `immediate`: must appear right now (a tooltip on hover);
- `userBlocking`: must land this frame but is lightweight (a dropdown);
- `normal`: heavy work the user is waiting for (rendering a data list);
- `low`: visible but not urgent (lazy-loading a popup);
- `idle`: background work the user did not initiate (a background sync).

```ts
@Component({
  selector: 'item-image',
  template: `<img [src]="src()" (mouseenter)="showTooltip()" (mouseleave)="hideTooltip()" />`,
})
export class ItemImageComponent {
  private readonly strategyProvider = inject(RxStrategyProvider);

  readonly src = input.required<string>();

  showTooltip() {
    this.strategyProvider
      .schedule(
        () => {
          // create tooltip — urgent, appears on hover
        },
        { strategy: 'immediate' },
      )
      .subscribe();
  }

  hideTooltip() {
    this.strategyProvider
      .schedule(
        () => {
          // destroy tooltip
        },
        { strategy: 'immediate' },
      )
      .subscribe();
  }
}
```

:::warning
Do not schedule large or non-urgent work at `immediate` (or `userBlocking`).
`immediate` renders everything without yielding, and `userBlocking` work goes
ahead of almost everything else, so a large render there holds back the rest of
your UI. Heavy, waited-on work belongs at `normal`; background work at
`low`/`idle`.
:::

## Schedule inside a stream with `scheduleWith`

When the work sits inside an RxJS pipeline, `scheduleWith` gives you an operator
you can drop into `.pipe()`, so each emission is processed under the chosen
priority. This is the idiomatic way to push a stream's side effects to the
background:

```ts
@Component({
  /* … */
})
export class BackgroundSyncComponent {
  private readonly strategyProvider = inject(RxStrategyProvider);
  private readonly webSocket = inject(WebSocketService);
  private readonly state = inject(StateService);

  constructor() {
    this.state.items$.pipe(this.strategyProvider.scheduleWith((items) => this.webSocket.syncItems(items), { strategy: 'idle' })).subscribe();
  }
}
```

## Render a large collection non-blockingly with `*rxFor`

The [`*rxFor`](../reference/rx-for.md) directive schedules the change detection of each rendered item
through the same strategy system, so a long list renders in frame-budgeted chunks
instead of one blocking synchronous pass. Set the `strategy` input to control the
priority:

```ts
@Component({
  selector: 'items-list',
  template: `
    <div id="items-list">
      <div *rxFor="let item of state.items$; strategy: 'normal'">
        <item-image [src]="item.image" />
        <item-dropdown [text]="item.text" />
      </div>
    </div>
  `,
})
export class ItemsListComponent {
  protected readonly state = inject(StateService);
}
```

`normal` is the default and the right choice for user-facing lists: it has a
generous render deadline, so the list keeps chunking while the user can still
scroll and click. For the other rendering knobs (`renderCallback`, `parent`,
`patchZone`) shared by every reactive directive, see
[How to tune rendering with strategies](./tune-rendering-with-strategies.md).

## Result

Heavy rendering and background work now yield to the main thread on a frame
budget instead of running in one blocking pass. Verify in Chrome DevTools'
Performance panel: the long tasks (the red-cornered blocks over ~50 ms) that
correspond to your rendering should split into shorter tasks with input handling
interleaved between them, and scrolling/clicking should stay responsive while the
work completes.

## Demos

One-off work with `schedule()`:

<Demo id="cdk-strategy-provider" />

A large collection with `*rxFor`:

<Demo id="strategies-essentials" />

More demos:

<DemoLinks ids={['strategies-comparison', 'strategies-pixel-priority']} />

## See also

- Directive references:
  - [`*rxFor`](../reference/rx-for.md)
  - [`*rxIf`](../reference/rx-if.md)
  - [`*rxLet`](../reference/rx-let.md)
  - [`*rxVirtualFor`](../reference/rx-virtual-for.md)
  - [`RxVirtualView`](../reference/rx-virtual-view.md)
- Reference: [`RxStrategyProvider`](/docs/packages/cdk/reference/rx-strategy-provider): `schedule()` and `scheduleWith()`.
- Reference: [concurrent strategies](/docs/packages/cdk/reference/concurrent-strategies): the strategy names, priorities, and render deadlines.
- Reference: [How to tune rendering with strategies](./tune-rendering-with-strategies.md): the `strategy`/`renderCallback`/`parent`/`patchZone` inputs on `*rxFor`, `*rxIf`, `*rxLet`, `*rxVirtualFor`.
- Concept: [Concurrent scheduling & the frame budget](/docs/concepts/concurrent-scheduling)
