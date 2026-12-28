import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RxStrategyNames } from '@rx-angular/cdk/render-strategies';
import { RxFor } from '@rx-angular/template/for';
import { BehaviorSubject } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';

const CELL_COUNT = 60;
const CELL_COST_MS = 3;

interface StrategyInfo {
  name: RxStrategyNames<string>;
  kind: 'Native' | 'Concurrent';
  priority: string;
  deadline: string;
}

const STRATEGIES: StrategyInfo[] = [
  { name: 'native', kind: 'Native', priority: 'none', deadline: 'none' },
  { name: 'local', kind: 'Native', priority: 'none', deadline: 'none' },
  { name: 'immediate', kind: 'Concurrent', priority: '1', deadline: '-1 ms' },
  {
    name: 'userBlocking',
    kind: 'Concurrent',
    priority: '2',
    deadline: '250 ms',
  },
  { name: 'normal', kind: 'Concurrent', priority: '3', deadline: '5 s' },
  { name: 'low', kind: 'Concurrent', priority: '4', deadline: '10 s' },
  { name: 'idle', kind: 'Concurrent', priority: '5', deadline: 'none' },
];

const DEFAULT_SELECTION = ['userBlocking', 'normal', 'low', 'idle'];

interface Cell {
  id: number;
  run: number;
}

interface Finish {
  after: number;
  rank: number;
}

interface Run {
  id: number;
  start: number;
  strategies: string[];
  finished: Record<string, Finish>;
  longestFrame: number;
}

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const COMPARISON_CODE = `@Component({
  imports: [RxFor, CellComponent],
  template: \`
    @for (strategy of strategies; track strategy) {
      <section>
        <h4>{{ strategy }}</h4>
        <app-cell
          *rxFor="let cell of cells$; strategy: strategy; trackBy: 'id'"
          [cell]="cell"
        />
      </section>
    }
  \`,
})
export class ComparisonComponent {
  strategies: RxStrategyNames[] = ['userBlocking', 'normal', 'low', 'idle'];
  cells$ = new BehaviorSubject<Cell[]>([]);

  render() {
    // One emission: every column gets the same 60 cells at the same moment.
    this.cells$.next(createCells(60)); // each cell costs ~3 ms to create
  }
}`;

/** Blocks the main thread for `ms`, like an expensive component would. */
function burn(ms: number): void {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    // busy wait on purpose
  }
}

/** A deliberately expensive cell: creating one costs ~3 ms. */
@Component({
  selector: 'rxa-comparison-cell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ``,
  host: { class: 'comparison-cell', '[attr.data-run]': 'cell().run' },
  styles: [
    `
      :host {
        display: block;
        aspect-ratio: 1;
        border-radius: 2px;
        background: var(--rxa-accent);
      }
    `,
  ],
})
export class ComparisonCellComponent {
  readonly cell = input.required<Cell>();

  constructor() {
    burn(CELL_COST_MS);
  }
}

@Component({
  selector: 'rxa-concurrent-strategies',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RxFor,
    ComparisonCellComponent,
    DocsLinkComponent,
    CodeHighlightComponent,
  ],
  template: `
    <rxa-docs-link
      docs="packages/cdk/reference/concurrent-strategies"
      source="apps/demos/src/app/features/template/strategies/comparison"
    />

    <h2>Render strategies compared</h2>
    <p class="text-muted">
      Each column renders the same {{ cellCount }} cells with
      <code>*rxFor</code> and its own strategy, all started by one emission.
      Each cell costs {{ cellCost }} ms. Watch the order the columns fill in:
      higher priority runs first, and a deadline forces the rest of a column out
      in one block.
    </p>

    <div class="card p-3 mb-3">
      <div class="pick" role="group" aria-label="Strategies to compare">
        <span class="pick__label">Compare</span>
        @for (s of strategies; track s.name) {
          <button
            class="btn btn-sm"
            [class.btn-secondary]="isSelected(s.name)"
            [class.btn-outline-secondary]="!isSelected(s.name)"
            [attr.aria-pressed]="isSelected(s.name)"
            [disabled]="running()"
            (click)="toggle(s.name)"
          >
            {{ s.name }}
          </button>
        }
      </div>

      <div class="actions">
        <button
          class="btn btn-primary"
          [disabled]="running() || !selected().length"
          (click)="render()"
        >
          {{ running() ? 'Rendering…' : 'Render all columns' }}
        </button>
        <span class="small text-muted">
          <span class="motion-only">
            The ball freezes while the main thread is blocked.
          </span>
          <span class="reduced-only">
            The frame counter stops while the main thread is blocked.
          </span>
        </span>
      </div>

      <div class="track" #track>
        <span class="ball" #ball></span>
        <span class="frame-clock" #clock aria-hidden="true"></span>
      </div>

      <div class="columns" #columns>
        @for (s of selectedInfo(); track s.name) {
          <section class="column" [attr.data-strategy]="s.name">
            <header class="column__head">
              <code>{{ s.name }}</code>
              <span class="small text-muted">
                @if (s.kind === 'Concurrent') {
                  priority {{ s.priority }}
                } @else {
                  no priority
                }
              </span>
            </header>
            <div class="cells">
              <rxa-comparison-cell
                *rxFor="let cell of cells$; strategy: s.name; trackBy: 'id'"
                [cell]="cell"
              />
            </div>
            <p class="column__status small" data-status>0 / {{ cellCount }}</p>
          </section>
        }
      </div>
    </div>

    <div class="card p-3 mb-3">
      <h3 class="step">Finish order of the last run</h3>
      @if (lastRun(); as run) {
        <table class="results">
          <thead>
            <tr>
              <th scope="col" class="num">Order</th>
              <th scope="col">Strategy</th>
              <th scope="col" class="num">Priority</th>
              <th scope="col" class="num">Deadline</th>
              <th scope="col" class="num">Done after</th>
            </tr>
          </thead>
          <tbody>
            @for (row of ranked(); track row.info.name) {
              <tr>
                <td class="num">{{ row.finish.rank }}</td>
                <td>
                  <code>{{ row.info.name }}</code>
                </td>
                <td class="num">{{ row.info.priority }}</td>
                <td class="num">{{ row.info.deadline }}</td>
                <td class="num">{{ ms(row.finish.after) }}</td>
              </tr>
            }
          </tbody>
        </table>
        <p class="hint mb-0">
          Longest frame during the run:
          <strong [attr.data-verdict]="verdict(run.longestFrame)">{{
            ms(run.longestFrame)
          }}</strong
          >.
          @if (hasBlocking(run)) {
            <code>native</code>, <code>local</code> and
            <code>immediate</code> render a whole column in one task, so the
            page freezes while they work.
          } @else {
            Add <code>immediate</code> or <code>native</code> to see a column
            that renders in one blocking task.
          }
        </p>
      } @else {
        <p class="text-muted mb-0">
          Click "Render all columns". The table lists the columns in the order
          they finished.
        </p>
      }
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="comparison.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      h2 {
        margin-bottom: 0.25rem;
      }
      .pick {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.35rem;
      }
      .pick__label {
        font-size: 0.85rem;
        color: var(--rxa-text-muted);
        margin-right: 0.15rem;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem 0.75rem;
        margin: 0.75rem 0 0.5rem;
      }
      .track {
        position: relative;
        height: 28px;
        border-radius: var(--rxa-radius-pill);
        background: var(--rxa-surface-2);
        border: 1px solid var(--rxa-border);
        overflow: hidden;
      }
      .ball {
        position: absolute;
        top: 3px;
        left: 3px;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: var(--rxa-accent);
        will-change: transform;
      }
      .columns {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
        gap: 0.5rem;
        margin-top: 0.75rem;
      }
      .column {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
        min-width: 0;
        padding: 0.5rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-2);
      }
      .column__head {
        display: flex;
        flex-direction: column;
        gap: 0.125rem;
      }
      .column__head code {
        padding: 0;
        background: none;
        font-size: 0.85rem;
      }
      .cells {
        display: grid;
        grid-template-columns: repeat(10, minmax(0, 1fr));
        align-content: start;
        gap: 2px;
        aspect-ratio: 10 / 6;
      }
      .column__status {
        margin: 0;
        color: var(--rxa-text-muted);
        font-variant-numeric: tabular-nums;
      }
      .step {
        margin: 0 0 0.5rem;
        font-size: 0.95rem;
        font-weight: 600;
      }
      .results {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.85rem;
        font-variant-numeric: tabular-nums;
      }
      .results th,
      .results td {
        padding: 0.3rem 0.4rem;
        border-bottom: 1px solid var(--rxa-border);
        text-align: left;
      }
      .results thead th {
        font-size: 0.75rem;
        font-weight: 600;
        color: var(--rxa-text-muted);
        vertical-align: bottom;
      }
      .results .num {
        text-align: right;
        white-space: nowrap;
      }
      .results code {
        padding: 0;
        background: none;
      }
      .hint {
        margin-top: 0.6rem;
        font-size: 0.85rem;
        color: var(--rxa-text-muted);
      }
      [data-verdict='good'] {
        color: var(--rxa-success);
      }
      [data-verdict='meh'] {
        color: var(--rxa-warn);
      }
      [data-verdict='bad'] {
        color: var(--rxa-danger);
      }
    `,
  ],
})
export class ComparisonComponent {
  protected readonly exampleCode = COMPARISON_CODE;
  protected readonly strategies = STRATEGIES;
  protected readonly cellCount = CELL_COUNT;
  protected readonly cellCost = CELL_COST_MS;

  protected readonly selected = signal<string[]>(DEFAULT_SELECTION);
  protected readonly selectedInfo = computed(() =>
    STRATEGIES.filter((s) => this.selected().includes(s.name)),
  );
  protected readonly running = signal(false);
  protected readonly lastRun = signal<Run | null>(null);
  protected readonly ranked = computed(() => {
    const run = this.lastRun();
    if (!run) {
      return [];
    }
    return STRATEGIES.filter((s) => run.finished[s.name])
      .map((info) => ({ info, finish: run.finished[info.name] }))
      .sort((a, b) => a.finish.rank - b.finish.rank);
  });

  protected readonly cells$ = new BehaviorSubject<Cell[]>([]);

  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private readonly ball = viewChild.required<ElementRef<HTMLElement>>('ball');
  private readonly clock = viewChild.required<ElementRef<HTMLElement>>('clock');
  private readonly columns =
    viewChild.required<ElementRef<HTMLElement>>('columns');
  private readonly destroyRef = inject(DestroyRef);

  private runId = 0;
  private current: Run | null = null;

  constructor() {
    afterNextRender(() => this.animate());
  }

  protected isSelected(name: string): boolean {
    return this.selected().includes(name);
  }

  protected toggle(name: string): void {
    this.selected.update((list) =>
      list.includes(name) ? list.filter((n) => n !== name) : [...list, name],
    );
  }

  protected render(): void {
    if (this.running()) {
      return;
    }
    this.running.set(true);
    // Start in a fresh task, so the click's own rendering is not measured.
    setTimeout(() => {
      const id = ++this.runId;
      this.current = {
        id,
        start: performance.now(),
        strategies: [...this.selected()],
        finished: {},
        longestFrame: 0,
      };
      this.cells$.next(
        Array.from({ length: CELL_COUNT }, (_, i) => ({
          id: id * CELL_COUNT + i,
          run: id,
        })),
      );
    });
  }

  protected ms(value: number): string {
    return `${Math.round(value).toLocaleString('en-US')} ms`;
  }

  protected hasBlocking(run: Run): boolean {
    return run.strategies.some((name) =>
      ['native', 'local', 'immediate'].includes(name),
    );
  }

  protected verdict(longestFrame: number): 'good' | 'meh' | 'bad' {
    return longestFrame > 100 ? 'bad' : longestFrame > 50 ? 'meh' : 'good';
  }

  /**
   * One requestAnimationFrame loop moves the ball, counts the cells of each
   * column and records when a column is complete. It writes to the DOM
   * directly, so it never triggers change detection itself.
   */
  private animate(): void {
    const ball = this.ball().nativeElement;
    const clock = this.clock().nativeElement;
    const track = this.track().nativeElement;
    const columns = this.columns().nativeElement;
    let last = performance.now();
    let frames = 0;
    let rafId = 0;

    const frame = () => {
      const now = performance.now();
      const run = this.current;
      const runId = String(this.runId);
      // Columns that complete in the same frame share a rank.
      const rank = run ? Object.keys(run.finished).length + 1 : 0;

      columns.querySelectorAll<HTMLElement>('.column').forEach((column) => {
        const name = column.dataset['strategy'] ?? '';
        const done = column.querySelectorAll(
          `.comparison-cell[data-run="${runId}"]`,
        ).length;
        const status = column.querySelector<HTMLElement>('[data-status]');
        const finish = run?.finished[name] ?? this.lastRun()?.finished[name];
        if (status) {
          status.textContent = finish
            ? `Done after ${this.ms(finish.after)}`
            : `${done} / ${CELL_COUNT}`;
        }
        if (run && done === CELL_COUNT && !run.finished[name]) {
          run.finished[name] = {
            after: now - run.start,
            rank,
          };
        }
      });

      if (run) {
        run.longestFrame = Math.max(
          run.longestFrame,
          now - Math.max(last, run.start),
        );
        if (run.strategies.every((name) => run.finished[name])) {
          this.current = null;
          this.lastRun.set({ ...run });
          this.running.set(false);
        }
      }
      last = now;

      const phase = (now % 2000) / 1000;
      const progress = phase < 1 ? phase : 2 - phase;
      const room = track.clientWidth - ball.offsetWidth - 6;
      ball.style.transform = `translateX(${progress * room}px)`;
      clock.textContent = `frame ${++frames}`;

      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    this.destroyRef.onDestroy(() => cancelAnimationFrame(rafId));
  }
}
