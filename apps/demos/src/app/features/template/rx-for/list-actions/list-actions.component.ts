import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxEffects } from '@rx-angular/state/effects';
import { RxFor } from '@rx-angular/template/for';
import { Subject } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import {
  LegacyReconciliationProvider,
  NewReconciliationProvider,
} from '../reconciliation-provider-directives';
import { ListOperationLog } from './list-operation-log';
import { Task, TaskRowComponent } from './task-row.component';

type Reconciler = 'legacy' | 'experimental';

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const LIST_ACTIONS_CODE = `@Component({
  imports: [RxFor, TaskRowComponent],
  // Optional: use the reconciliation algorithm of the native @for.
  providers: [provideExperimentalRxForReconciliation()],
  template: \`
    <app-task-row
      *rxFor="
        let task of visibleTasks;
        trackBy: 'id';
        renderCallback: rendered;
        let index = index
      "
      [task]="task"
      [index]="index"
    />
  \`,
})
export class BacklogComponent {
  readonly tasks = signal<Task[]>(createTasks());
  readonly filter = signal('');
  readonly visibleTasks = computed(() =>
    this.tasks().filter((t) => t.title.includes(this.filter())),
  );
  // Emits once rxFor has applied a change to the DOM.
  readonly rendered = new Subject<Task[]>();

  moveFirstToEnd() {
    this.tasks.update(([first, ...rest]) => [...rest, first]);
  }

  updateOne(id: number) {
    // Same id, new object: rxFor updates the row's view in place.
    this.tasks.update((list) =>
      list.map((t) => (t.id === id ? { ...t, estimate: t.estimate + 1 } : t)),
    );
  }
}`;

const TITLES = [
  'Fix the login redirect',
  'Write the release notes',
  'Add dark mode to settings',
  'Cache the search results',
  'Remove the old billing page',
  'Translate the onboarding',
  'Upgrade to the new router',
  'Track failed payments',
  'Speed up the image upload',
  'Show unread counts in the menu',
  'Export reports as CSV',
  'Retry failed webhooks',
  'Add keyboard shortcuts',
  'Archive inactive projects',
];
const START_COUNT = 8;
const ESTIMATES = [1, 2, 3, 5, 8];

function randomInt(max: number): number {
  return Math.floor(Math.random() * max);
}

function createTask(id: number): Task {
  return {
    id,
    title: TITLES[id],
    estimate: ESTIMATES[randomInt(ESTIMATES.length)],
  };
}

function createTasks(): Task[] {
  return Array.from({ length: START_COUNT }, (_, id) => createTask(id));
}

@Component({
  selector: 'rxa-rx-for-list-actions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RxFor,
    TaskRowComponent,
    LegacyReconciliationProvider,
    NewReconciliationProvider,
    DocsLinkComponent,
    CodeHighlightComponent,
  ],
  providers: [ListOperationLog],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-for"
      source="apps/demos/src/app/features/template/rx-for/list-actions"
    />

    <h2>rxFor: insert, move, remove and update with trackBy</h2>
    <p class="text-muted">
      A backlog rendered with <code>*rxFor</code> and
      <code>trackBy: 'id'</code>. Each button changes the list the way real data
      does. rxFor compares the old and new list by id and only inserts, moves,
      removes or updates the rows that changed: they are marked below, and the
      counters show what happened in the DOM.
    </p>

    <div class="card p-3 mb-3">
      <div class="actions">
        <button
          class="btn btn-primary btn-sm"
          (click)="insert()"
          [disabled]="tasks().length >= maxTasks"
        >
          Insert
        </button>
        <button
          class="btn btn-outline-primary btn-sm"
          (click)="remove()"
          [disabled]="!tasks().length"
        >
          Remove
        </button>
        <button
          class="btn btn-outline-primary btn-sm"
          (click)="updateOne()"
          [disabled]="!tasks().length"
        >
          Update one
        </button>
        <button
          class="btn btn-outline-primary btn-sm"
          (click)="swapFirstAndLast()"
          [disabled]="tasks().length < 2"
        >
          Swap first and last
        </button>
        <button
          class="btn btn-outline-primary btn-sm"
          (click)="moveFirstToEnd()"
          [disabled]="tasks().length < 2"
        >
          Move first to end
        </button>
        <button class="btn btn-outline-secondary btn-sm" (click)="reset()">
          Reset
        </button>
      </div>

      <div class="options">
        <label class="filter">
          Filter
          <input
            class="rxa-demo-input"
            type="search"
            placeholder="e.g. add"
            [value]="filter()"
            (input)="setFilter($any($event.target).value)"
          />
        </label>
        <div class="reconciler">
          <span class="caption" id="reconciler-label">Reconciler</span>
          <div class="modes" role="group" aria-labelledby="reconciler-label">
            @for (option of reconcilers; track option.id) {
              <button
                class="btn btn-sm"
                [attr.aria-pressed]="reconciler() === option.id"
                [class.btn-secondary]="reconciler() === option.id"
                [class.btn-outline-secondary]="reconciler() !== option.id"
                (click)="setReconciler(option.id)"
              >
                {{ option.label }}
              </button>
            }
          </div>
        </div>
      </div>

      <p class="last-change" aria-live="polite">
        Last change: <strong>{{ summary().label || 'none' }}</strong>
      </p>
      <div class="rxa-stat-row stats">
        <div class="rxa-stat">
          <span class="rxa-stat-label">Inserted</span>
          <span class="rxa-stat-value">{{ summary().added }}</span>
        </div>
        <div class="rxa-stat">
          <span class="rxa-stat-label">Moved</span>
          <span class="rxa-stat-value">{{ summary().moved }}</span>
        </div>
        <div class="rxa-stat">
          <span class="rxa-stat-label">Removed</span>
          <span class="rxa-stat-value">{{ summary().removed }}</span>
        </div>
        <div class="rxa-stat">
          <span class="rxa-stat-label">Updated</span>
          <span class="rxa-stat-value">{{ summary().updated }}</span>
        </div>
      </div>

      <div class="list" #list>
        @if (reconciler() === 'experimental') {
          <ng-container provideExperimentalReconciliation>
            <rxa-task-row
              *rxFor="
                let task of visibleTasks;
                trackBy: 'id';
                renderCallback: rendered;
                let index = index
              "
              [task]="task"
              [index]="index"
            />
          </ng-container>
        } @else {
          <ng-container provideLegacyReconciliation>
            <rxa-task-row
              *rxFor="
                let task of visibleTasks;
                trackBy: 'id';
                renderCallback: rendered;
                let index = index
              "
              [task]="task"
              [index]="index"
            />
          </ng-container>
        }
      </div>
      @if (!visibleTasks().length) {
        <p class="text-muted empty">
          No tasks to show. Clear the filter or insert a task.
        </p>
      }

      <p class="hint text-muted">
        @if (reconciler() === 'legacy') {
          The default reconciler uses Angular's <code>IterableDiffer</code>.
          Press <em>Move first to end</em> or <em>Swap first and last</em>: it
          moves every row in between too. Then switch to the
          <code>&#64;for</code> algorithm and compare.
        } @else {
          The <code>&#64;for</code> algorithm moves only the rows that changed
          place: one DOM move for <em>Move first to end</em>, two for
          <em>Swap first and last</em>.
        }
      </p>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="backlog.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .actions,
      .options {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
      }
      .options {
        margin-top: 0.75rem;
        align-items: flex-start;
        column-gap: 1.5rem;
        row-gap: 0.75rem;
      }
      .filter {
        display: inline-flex;
        flex-direction: column;
        gap: 0.25rem;
        margin: 0;
        font-size: 0.8125rem;
        font-weight: 600;
        color: var(--rxa-text-muted);
      }
      .filter input {
        width: 14rem;
        max-width: 100%;
        font-weight: 400;
      }
      .reconciler {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        min-width: 0;
      }
      .caption {
        font-size: 0.8125rem;
        font-weight: 600;
        color: var(--rxa-text-muted);
      }
      .modes {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem;
      }
      .last-change {
        margin: 0.75rem 0 0.5rem;
        min-height: 2.6em;
        font-size: 0.875rem;
      }
      .stats .rxa-stat {
        flex: 1 1 4.25rem;
      }
      .list {
        container-type: inline-size;
        display: grid;
        gap: 0.2rem;
        margin-top: 0.75rem;
        padding: 0.25rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        min-height: 2.75rem;
      }
      .empty {
        margin: 0.5rem 0 0;
        font-size: 0.875rem;
      }
      .hint {
        margin: 0.6rem 0 0;
        font-size: 0.8125rem;
      }
    `,
  ],
})
export class ListActionsComponent {
  protected readonly exampleCode = LIST_ACTIONS_CODE;
  protected readonly maxTasks = TITLES.length;
  protected readonly reconcilers: { id: Reconciler; label: string }[] = [
    { id: 'legacy', label: 'Default (IterableDiffer)' },
    { id: 'experimental', label: '@for algorithm' },
  ];

  protected readonly tasks = signal<Task[]>(createTasks());
  protected readonly filter = signal('');
  protected readonly visibleTasks = computed(() => {
    const filter = this.filter().trim().toLowerCase();
    return this.tasks().filter((task) =>
      task.title.toLowerCase().includes(filter),
    );
  });
  protected readonly reconciler = signal<Reconciler>('legacy');
  protected readonly rendered = new Subject<Task[]>();

  private readonly log = inject(ListOperationLog);
  protected readonly summary = this.log.summary;
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');

  constructor() {
    afterNextRender(() =>
      this.log.observe(this.list().nativeElement, 'First render'),
    );
    let firstRender = true;
    rxEffects(({ register }) =>
      register(this.rendered, () => {
        this.log.flush();
        if (firstRender) {
          // Count the first render, but don't mark every row as new.
          firstRender = false;
          this.log.clearMarks();
        }
      }),
    );
  }

  protected insert(): void {
    const used = new Set(this.tasks().map((task) => task.id));
    const free = TITLES.map((_, id) => id).filter((id) => !used.has(id));
    if (!free.length) {
      return;
    }
    const task = createTask(free[randomInt(free.length)]);
    this.change(`Insert "${task.title}"`, (list) => {
      const at = randomInt(list.length + 1);
      return [...list.slice(0, at), task, ...list.slice(at)];
    });
  }

  protected remove(): void {
    const list = this.tasks();
    const removed = list[randomInt(list.length)];
    this.change(`Remove "${removed.title}"`, () =>
      list.filter((task) => task !== removed),
    );
  }

  protected updateOne(): void {
    const list = this.tasks();
    const target = list[randomInt(list.length)];
    const estimate = ESTIMATES[(ESTIMATES.indexOf(target.estimate) + 1) % 5];
    this.change(
      `Update "${target.title}" to ${estimate} ${estimate === 1 ? 'pt' : 'pts'}`,
      () =>
        list.map((task) => (task === target ? { ...task, estimate } : task)),
    );
  }

  protected swapFirstAndLast(): void {
    this.change('Swap first and last', (list) => {
      const next = [...list];
      [next[0], next[next.length - 1]] = [next[next.length - 1], next[0]];
      return next;
    });
  }

  protected moveFirstToEnd(): void {
    this.change('Move first to end', ([first, ...rest]) => [...rest, first]);
  }

  protected reset(): void {
    this.filter.set('');
    this.change('Reset', () => createTasks());
  }

  protected setFilter(value: string): void {
    this.log.begin('Filter');
    this.filter.set(value);
  }

  protected setReconciler(reconciler: Reconciler): void {
    if (reconciler === this.reconciler()) {
      return;
    }
    // Switching re-creates the list: every row is inserted again.
    this.log.begin('Switch reconciler');
    this.reconciler.set(reconciler);
  }

  private change(label: string, update: (list: Task[]) => Task[]): void {
    this.log.begin(label);
    this.tasks.update(update);
  }
}
