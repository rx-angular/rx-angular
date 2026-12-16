import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RxFor } from '@rx-angular/template/for';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import { BoardTask, BoardTaskComponent, RenderLog } from './render-log';

interface Column {
  id: string;
  name: string;
  tasks: BoardTask[];
}

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const NESTED_LISTS_CODE = `@Component({
  imports: [RxFor, TaskComponent], // TaskComponent is OnPush
  template: \`
    <section *rxFor="let column of columns; trackBy: 'id'; let select = select">
      <h3>{{ column.name }}</h3>
      <app-task
        *rxFor="let task of select(['tasks']); trackBy: 'id'"
        [task]="task"
      />
    </section>
  \`,
})
export class BoardComponent {
  readonly columns = signal<Column[]>(createBoard());

  editTask(columnId: string, taskId: number) {
    // New objects along the path: column, tasks array and task.
    // Everything else keeps its reference, so it does not render.
    this.columns.update((columns) =>
      columns.map((column) =>
        column.id !== columnId
          ? column
          : {
              ...column,
              tasks: column.tasks.map((task) =>
                task.id === taskId
                  ? { ...task, estimate: task.estimate + 1 }
                  : task,
              ),
            },
      ),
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
];
const ESTIMATES = [1, 2, 3, 5, 8];
const MAX_TASKS = TITLES.length;

function randomInt(max: number): number {
  return Math.floor(Math.random() * max);
}

function task(id: number): BoardTask {
  return { id, title: TITLES[id], estimate: ESTIMATES[id % ESTIMATES.length] };
}

function createBoard(): Column[] {
  return [
    { id: 'todo', name: 'To do', tasks: [task(0), task(1), task(2), task(3)] },
    { id: 'doing', name: 'In progress', tasks: [task(4), task(5), task(6)] },
    { id: 'done', name: 'Done', tasks: [task(7), task(8)] },
  ];
}

@Component({
  selector: 'rxa-rx-for-nested-lists',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RxFor,
    BoardTaskComponent,
    DocsLinkComponent,
    CodeHighlightComponent,
  ],
  providers: [RenderLog],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-for"
      source="apps/demos/src/app/features/template/rx-for/nested-lists"
    />

    <h2>rxFor: nested lists with select()</h2>
    <p class="text-muted">
      A board of columns, each with its own tasks. The outer
      <code>*rxFor</code> renders the columns; each column renders its tasks
      with an inner <code>*rxFor</code> fed by <code>select(['tasks'])</code>.
      Change the board and watch the render count on each task: only the tasks
      whose object changed render again, and they are marked.
    </p>

    <div class="card p-3 mb-3">
      <div class="actions">
        <button class="btn btn-primary btn-sm" (click)="editTask()">
          Edit a task
        </button>
        <button
          class="btn btn-outline-primary btn-sm"
          (click)="addTask()"
          [disabled]="taskCount() >= maxTasks"
        >
          Add a task
        </button>
        <button
          class="btn btn-outline-primary btn-sm"
          (click)="moveTask()"
          [disabled]="!canMove()"
        >
          Move a task to the next column
        </button>
        <button class="btn btn-outline-primary btn-sm" (click)="renameColumn()">
          Rename a column
        </button>
        <button class="btn btn-outline-secondary btn-sm" (click)="reset()">
          Reset
        </button>
      </div>

      <p class="last-change" aria-live="polite">
        Last change: <strong>{{ log.label() }}</strong
        >.
        <span class="result">
          Task rows rendered:
          <strong class="num"
            >{{ log.rendered() }} of {{ taskCount() }}</strong
          ></span
        >
      </p>

      <div class="board">
        <section
          class="column"
          *rxFor="let column of columns; trackBy: 'id'; let select = select"
        >
          <h3 class="column__title">
            {{ column.name }}
            <span class="column__count">{{ column.tasks.length }}</span>
          </h3>
          <div class="column__tasks">
            <rxa-board-task
              *rxFor="let task of select(['tasks']); trackBy: 'id'"
              [task]="task"
            />
          </div>
        </section>
      </div>
      <p class="hint text-muted">
        <em>Rename a column</em> gives the column a new object but keeps its
        tasks array, so no task renders. A task moved to the next column is a
        new row in that column's list, so its count starts again at 1.
      </p>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="board.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
      .last-change {
        margin: 0.75rem 0;
        min-height: 2.6em;
        font-size: 0.875rem;
      }
      .result {
        white-space: nowrap;
      }
      .num {
        font-variant-numeric: tabular-nums;
      }
      .board {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
        gap: 0.75rem;
        align-items: start;
      }
      .hint {
        margin: 0.75rem 0 0;
        font-size: 0.8125rem;
      }
      .column {
        min-width: 0;
        padding: 0.6rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-2);
      }
      .column__title {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        margin: 0 0 0.5rem;
        font-size: 0.95rem;
        font-weight: 600;
      }
      .column__count {
        min-width: 1.5rem;
        padding: 0.05rem 0.45rem;
        border-radius: var(--rxa-radius-pill);
        background: var(--rxa-surface-3);
        color: var(--rxa-text-muted);
        font-size: 0.8rem;
        font-variant-numeric: tabular-nums;
        text-align: center;
      }
      .column__tasks {
        display: grid;
        gap: 0.4rem;
        min-height: 2.5rem;
      }
    `,
  ],
})
export class RxForNestedListsComponent {
  protected readonly exampleCode = NESTED_LISTS_CODE;
  protected readonly maxTasks = MAX_TASKS;
  protected readonly log = inject(RenderLog);

  protected readonly columns = signal<Column[]>(createBoard());
  protected readonly taskCount = computed(() =>
    this.columns().reduce((sum, column) => sum + column.tasks.length, 0),
  );
  protected readonly canMove = computed(() =>
    this.columns()
      .slice(0, -1)
      .some((column) => column.tasks.length),
  );

  protected editTask(): void {
    const all = this.columns().flatMap((column) =>
      column.tasks.map((t) => ({ column, task: t })),
    );
    if (!all.length) {
      return;
    }
    const { column, task: target } = all[randomInt(all.length)];
    const estimate =
      ESTIMATES[(ESTIMATES.indexOf(target.estimate) + 1) % ESTIMATES.length];
    this.log.begin(`edit "${target.title}"`);
    this.updateColumn(column.id, (tasks) =>
      tasks.map((t) => (t === target ? { ...t, estimate } : t)),
    );
  }

  protected addTask(): void {
    const used = new Set(
      this.columns().flatMap((column) => column.tasks.map((t) => t.id)),
    );
    const free = TITLES.map((_, id) => id).filter((id) => !used.has(id));
    if (!free.length) {
      return;
    }
    const added = task(free[randomInt(free.length)]);
    this.log.begin(`add "${added.title}" to To do`);
    this.updateColumn('todo', (tasks) => [...tasks, added]);
  }

  protected moveTask(): void {
    const columns = this.columns();
    const from = columns
      .slice(0, -1)
      .map((column, index) => ({ column, index }))
      .filter(({ column }) => column.tasks.length);
    if (!from.length) {
      return;
    }
    const { column, index } = from[randomInt(from.length)];
    const moved = column.tasks[0];
    const to = columns[index + 1];
    this.log.begin(`move "${moved.title}" to ${to.name}`);
    this.columns.update((list) =>
      list.map((c) =>
        c === column
          ? { ...c, tasks: c.tasks.slice(1) }
          : c === to
            ? { ...c, tasks: [moved, ...c.tasks] }
            : c,
      ),
    );
  }

  protected renameColumn(): void {
    const names: Record<string, [string, string]> = {
      todo: ['To do', 'Backlog'],
      doing: ['In progress', 'Doing'],
      done: ['Done', 'Shipped'],
    };
    const columns = this.columns();
    const target = columns[randomInt(columns.length)];
    const [a, b] = names[target.id];
    const name = target.name === a ? b : a;
    this.log.begin(`rename "${target.name}" to "${name}"`);
    this.columns.update((list) =>
      // A new column object, but the same tasks array.
      list.map((c) => (c === target ? { ...c, name } : c)),
    );
  }

  protected reset(): void {
    this.log.begin('reset');
    this.columns.set(createBoard());
  }

  private updateColumn(
    id: string,
    update: (tasks: BoardTask[]) => BoardTask[],
  ): void {
    this.columns.update((list) =>
      list.map((c) => (c.id === id ? { ...c, tasks: update(c.tasks) } : c)),
    );
  }
}
