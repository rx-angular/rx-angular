import { ChangeDetectionStrategy, Component } from '@angular/core';
import { insert, remove, update } from '@rx-angular/cdk/transformations';
import { rxState } from '@rx-angular/state';
import { map, Observable, startWith, Subject, switchMap, timer } from 'rxjs';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';

interface Task {
  id: number;
  title: string;
  done: boolean;
}

interface TaskState {
  tasks: Task[];
  loading: boolean;
  query: string;
}

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const RX_STATE_CODE = `interface TaskState {
  tasks: Task[];
  loading: boolean;
  query: string;
}

export class TaskListComponent {
  private readonly api = inject(TaskApi);
  private readonly reload$ = new Subject<void>();

  private readonly state = rxState<TaskState>(({ set, connect }) => {
    set({ tasks: [], loading: true, query: '' });

    // the async source fills tasks and loading from one stream
    connect(
      this.reload$.pipe(
        startWith(undefined),
        switchMap(() =>
          this.api.loadTasks().pipe(
            map((tasks) => ({ tasks, loading: false })),
            startWith({ loading: true }),
          ),
        ),
      ),
    );
  });

  // signals for the template
  readonly tasks = this.state.signal('tasks');
  readonly loading = this.state.signal('loading');

  // derived views: the stored tasks stay untouched
  readonly shown = this.state.computed(({ tasks, query }) =>
    tasks().filter((t) =>
      t.title.toLowerCase().includes(query().toLowerCase()),
    ),
  );
  readonly doneCount = this.state.computed(
    ({ tasks }) => tasks().filter((t) => t.done).length,
  );

  filter(query: string) {
    this.state.set({ query });
  }

  reload() {
    this.reload$.next();
  }

  // immutable updates with @rx-angular/cdk/transformations
  add(task: Task) {
    this.state.set('tasks', ({ tasks }) => insert(tasks, task));
  }
  toggle(task: Task) {
    this.state.set('tasks', ({ tasks }) =>
      update(tasks, { ...task, done: !task.done }, 'id'),
    );
  }
  remove(task: Task) {
    this.state.set('tasks', ({ tasks }) => remove(tasks, task, 'id'));
  }
}`;

const TASKS: Task[] = [
  { id: 1, title: 'Write the release notes', done: true },
  { id: 2, title: 'Review the pull request for the search page', done: false },
  { id: 3, title: 'Fix the flaky login test', done: false },
  { id: 4, title: 'Update the Angular version', done: false },
  { id: 5, title: 'Plan the next sprint', done: false },
];

const NEW_TASKS = [
  'Reply to the design feedback',
  'Book the team offsite',
  'Clean up the old feature flags',
  'Measure the bundle size',
];

/** A fake request: answers after 0.9 s with fresh copies of the tasks. */
function loadTasks(): Observable<Task[]> {
  return timer(900).pipe(map(() => TASKS.map((task) => ({ ...task }))));
}

/**
 * rxState(): an async source connected into state, set() for writes, and
 * signal() / computed() for reads.
 */
@Component({
  selector: 'rxa-signal-state',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/state/reference/rx-state"
      source="apps/demos/src/app/features/state/signal-state"
    />

    <h2>rxState: connect, set and signals</h2>
    <p class="text-muted">
      A task list kept in <code>rxState()</code>. The tasks come from an async
      source through <code>connect()</code>, edits and the filter are written
      with <code>set()</code>, and the template reads <code>signal()</code> and
      <code>computed()</code>. Type a filter, then clear it: every task comes
      back, because the filtered list is derived, not stored.
    </p>

    <div class="card p-3 mb-3">
      <div class="readout">
        <div class="stat">
          <span class="label"><code>tasks().length</code></span>
          <span class="value">{{ tasks().length }}</span>
        </div>
        <div class="stat">
          <span class="label"><code>shown().length</code></span>
          <span class="value">{{ shown().length }}</span>
        </div>
        <div class="stat">
          <span class="label"><code>doneCount()</code></span>
          <span class="value">{{ doneCount() }}</span>
        </div>
      </div>

      <div class="toolbar">
        <div class="group search">
          <label class="caption" for="rx-state-filter">
            Filter tasks: <code>set(&#123; query &#125;)</code>
          </label>
          <input
            #filterInput
            id="rx-state-filter"
            class="rxa-demo-input"
            type="search"
            placeholder="for example test"
            (input)="filter(filterInput.value)"
          />
        </div>
        <div class="group">
          <span class="caption"><code>insert()</code></span>
          <button class="btn btn-primary" (click)="add()">Add a task</button>
        </div>
        <div class="group">
          <span class="caption"
            >Run the <code>connect()</code> source again</span
          >
          <button
            class="btn btn-outline-primary"
            [disabled]="loading()"
            (click)="reload()"
          >
            {{ loading() ? 'Loading…' : 'Reload' }}
          </button>
        </div>
      </div>

      @if (loading() && tasks().length === 0) {
        <p class="text-muted placeholder">Loading tasks…</p>
      } @else {
        <ul class="tasks" aria-live="polite">
          @for (task of shown(); track task.id) {
            <li>
              <label class="task">
                <input
                  type="checkbox"
                  [checked]="task.done"
                  (change)="toggle(task)"
                />
                <span [class.done]="task.done">{{ task.title }}</span>
              </label>
              <button
                class="btn btn-sm btn-outline-secondary"
                [attr.aria-label]="'Remove ' + task.title"
                (click)="remove(task)"
              >
                Remove
              </button>
            </li>
          } @empty {
            <li class="text-muted">
              {{
                tasks().length
                  ? 'No task matches the filter.'
                  : 'No tasks left. Reload to fetch them again.'
              }}
            </li>
          }
        </ul>
      }
      <p class="text-muted small mb-0 mt-2">
        Tick a task to run <code>update()</code>, remove one with
        <code>remove()</code>. <b>Reload</b> replaces your edits with what the
        source returns.
      </p>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="task-list.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .readout {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.5rem;
        margin-bottom: 1rem;
      }
      .readout > * {
        min-width: 0;
      }
      .stat {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        padding: 0.75rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-2);
      }
      .value {
        font-size: clamp(1.25rem, 5vw, 1.75rem);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: var(--rxa-text);
      }
      .label,
      .caption {
        font-size: 0.8rem;
        color: var(--rxa-text-muted);
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: 1rem;
        margin-bottom: 0.75rem;
      }
      .group {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 0.35rem;
        min-width: 0;
      }
      .search {
        align-items: stretch;
        flex: 1 1 14rem;
      }
      .placeholder {
        margin: 0;
        padding: 0.75rem 0;
      }
      .tasks {
        list-style: none;
        margin: 0;
        padding: 0;
        border-top: 1px solid var(--rxa-border);
      }
      .tasks li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.35rem 0;
        border-bottom: 1px solid var(--rxa-border);
      }
      .task {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        min-width: 0;
        cursor: pointer;
      }
      .task input {
        flex: none;
        width: 1rem;
        height: 1rem;
      }
      .done {
        text-decoration: line-through;
      }
    `,
  ],
})
export class SignalStateComponent {
  protected readonly exampleCode = RX_STATE_CODE;

  private readonly reload$ = new Subject<void>();

  private readonly state = rxState<TaskState>(({ set, connect }) => {
    set({ tasks: [], loading: true, query: '' });

    connect(
      this.reload$.pipe(
        startWith(undefined),
        switchMap(() =>
          loadTasks().pipe(
            map((tasks) => ({ tasks, loading: false })),
            startWith({ loading: true }),
          ),
        ),
      ),
    );
  });

  protected readonly tasks = this.state.signal('tasks');
  protected readonly loading = this.state.signal('loading');
  protected readonly shown = this.state.computed(({ tasks, query }) =>
    tasks().filter((t) =>
      t.title.toLowerCase().includes(query().trim().toLowerCase()),
    ),
  );
  protected readonly doneCount = this.state.computed(
    ({ tasks }) => tasks().filter((t) => t.done).length,
  );

  private nextId = 100;

  filter(query: string): void {
    this.state.set({ query });
  }

  reload(): void {
    this.reload$.next();
  }

  add(): void {
    const id = this.nextId++;
    const task: Task = {
      id,
      title: NEW_TASKS[id % NEW_TASKS.length],
      done: false,
    };
    this.state.set('tasks', ({ tasks }) => insert(tasks, task));
  }

  toggle(task: Task): void {
    this.state.set('tasks', ({ tasks }) =>
      update(tasks, { ...task, done: !task.done }, 'id'),
    );
  }

  remove(task: Task): void {
    this.state.set('tasks', ({ tasks }) => remove(tasks, task, 'id'));
  }
}
