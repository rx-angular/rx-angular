import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import {
  RxConcurrentStrategyNames,
  rxScheduleTask,
} from '@rx-angular/cdk/render-strategies';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';

/** Scheduled in this order: the least urgent strategy first. */
const STRATEGIES: RxConcurrentStrategyNames[] = [
  'idle',
  'low',
  'normal',
  'userBlocking',
  'immediate',
];
const DELAY_MS = 2000;

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const EXAMPLE_CODE = `import { rxScheduleTask } from '@rx-angular/cdk/render-strategies';

export class ScheduleTaskComponent {
  readonly ran = signal<string[]>([]);
  readonly status = signal('idle');
  private cancelDelayed?: () => void;

  // Priority: scheduled from idle to immediate, run from immediate to idle.
  scheduleAll() {
    for (const strategy of ['idle', 'low', 'normal', 'userBlocking', 'immediate'] as const) {
      rxScheduleTask(
        () => this.ran.update((order) => [...order, strategy]),
        { strategy },
      );
    }
  }

  // Delay: the task is queued after 2 s.
  scheduleDelayed() {
    this.status.set('pending');
    this.cancelDelayed = rxScheduleTask(() => this.status.set('ran'), {
      strategy: 'low',
      delay: 2000,
    });
  }

  // Cancel: the work never runs.
  cancel() {
    this.cancelDelayed?.();
    this.status.set('canceled');
  }
}`;

type DelayedStatus =
  | { kind: 'none' }
  | { kind: 'pending' }
  | { kind: 'ran'; after: number }
  | { kind: 'canceled'; after: number };

/**
 * rxScheduleTask: tasks run in the order of their strategy, can be delayed,
 * and can be canceled until they ran.
 */
@Component({
  selector: 'rxa-schedule-task-demo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/cdk/reference/rx-schedule-task"
      source="apps/demos/src/app/features/cdk/schedule-task"
    />

    <h2>rxScheduleTask: priority, delay and cancel</h2>
    <p class="text-muted">
      <code>rxScheduleTask()</code> puts a function on the queue of the
      concurrent scheduler. The <code>strategy</code> sets its priority, a
      <code>delay</code> holds it back, and the returned function cancels it.
    </p>

    <div class="card p-3 mb-3">
      <h3 class="rxa-demo-section-title">Priority</h3>
      <p class="text-muted small">
        One task per strategy, scheduled with the least urgent one first. They
        run with the most urgent one first.
      </p>

      <div class="rxa-demo-label">Scheduled in this order</div>
      <ol class="order" aria-label="Order the tasks are scheduled in">
        @for (strategy of strategies; track strategy) {
          <li class="badge fs-6">{{ strategy }}</li>
        }
      </ol>

      <div class="rxa-demo-controls my-2">
        <button class="btn btn-primary" (click)="scheduleAll()">
          Schedule the {{ strategies.length }} tasks
        </button>
      </div>

      <div class="rxa-demo-label">Ran in this order</div>
      <ol class="order" aria-live="polite" aria-label="Order the tasks ran in">
        @for (strategy of ran(); track strategy) {
          <li class="badge fs-6 ran">{{ strategy }}</li>
        } @empty {
          <li class="text-muted small">Nothing ran yet.</li>
        }
      </ol>
    </div>

    <div class="card p-3 mb-3">
      <h3 class="rxa-demo-section-title">Delay and cancel</h3>
      <p class="text-muted small">
        A task with <code>delay: {{ delay }}</code
        >. Cancel it before the delay is over, and its work never runs.
      </p>

      <div class="rxa-demo-controls">
        <button
          class="btn btn-primary"
          [disabled]="delayed().kind === 'pending'"
          (click)="scheduleDelayed()"
        >
          Schedule in {{ delay / 1000 }} s
        </button>
        <button
          class="btn btn-outline-danger"
          [disabled]="delayed().kind !== 'pending'"
          (click)="cancel()"
        >
          Cancel
        </button>
      </div>

      <p class="status mb-0" aria-live="polite">
        @let state = delayed();
        @switch (state.kind) {
          @case ('none') {
            <span class="text-muted">Nothing scheduled.</span>
          }
          @case ('pending') {
            <span>Scheduled: the work runs in {{ delay / 1000 }} s…</span>
          }
          @case ('ran') {
            <span>The work ran after {{ ms(state.after) }}.</span>
          }
          @case ('canceled') {
            <span>
              Canceled after {{ ms(state.after) }}: the work never ran.
            </span>
          }
        }
      </p>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="schedule-task.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .order {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.4rem;
        min-height: 2rem;
        margin: 0.35rem 0 0.75rem;
        padding: 0;
        list-style: none;
        counter-reset: order;
      }
      .order .badge {
        font-family: var(--rxa-mono);
        border: 1px solid var(--rxa-border);
        counter-increment: order;
      }
      .order .badge::before {
        content: counter(order) '.';
        color: var(--rxa-text-muted);
      }
      .order .ran {
        border-color: var(--rxa-success);
      }
      .status {
        margin-top: 0.75rem;
        padding: 0.75rem;
        min-height: 3rem;
        border-radius: var(--rxa-radius-sm);
        border: 1px solid var(--rxa-border);
        background: var(--rxa-surface-2);
        font-variant-numeric: tabular-nums;
      }
    `,
  ],
})
export class ScheduleTaskComponent {
  protected readonly exampleCode = EXAMPLE_CODE;
  protected readonly strategies = STRATEGIES;
  protected readonly delay = DELAY_MS;

  protected readonly ran = signal<RxConcurrentStrategyNames[]>([]);
  protected readonly delayed = signal<DelayedStatus>({ kind: 'none' });

  /** Cancel functions of the tasks that did not run yet. */
  private readonly pending = new Set<() => void>();
  private cancelDelayed: (() => void) | null = null;
  private delayedAt = 0;

  constructor() {
    // a task outlives the component: cancel what is still queued
    inject(DestroyRef).onDestroy(() => {
      this.pending.forEach((cancel) => cancel());
      this.cancelDelayed?.();
    });
  }

  protected scheduleAll(): void {
    // a second click starts over: drop what the first one left on the queue
    this.pending.forEach((cancel) => cancel());
    this.pending.clear();
    this.ran.set([]);

    for (const strategy of STRATEGIES) {
      const cancel = rxScheduleTask(
        () => {
          this.pending.delete(cancel);
          this.ran.update((order) => [...order, strategy]);
        },
        { strategy },
      );
      this.pending.add(cancel);
    }
  }

  protected scheduleDelayed(): void {
    this.delayedAt = performance.now();
    this.delayed.set({ kind: 'pending' });
    this.cancelDelayed = rxScheduleTask(
      () => {
        this.cancelDelayed = null;
        this.delayed.set({
          kind: 'ran',
          after: performance.now() - this.delayedAt,
        });
      },
      { strategy: 'low', delay: DELAY_MS },
    );
  }

  protected cancel(): void {
    this.cancelDelayed?.();
    this.cancelDelayed = null;
    this.delayed.set({
      kind: 'canceled',
      after: performance.now() - this.delayedAt,
    });
  }

  protected ms(value: number): string {
    return `${Math.round(value).toLocaleString('en-US')} ms`;
  }
}
