import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxEffects } from '@rx-angular/state/effects';
import {
  AutoSizeVirtualScrollStrategy,
  RxVirtualFor,
  RxVirtualScrollViewportComponent,
} from '@rx-angular/template/virtual-scrolling';
import { BehaviorSubject, debounceTime, Subject } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import { DemoItem, makeItems, VF_DEMO_STYLES } from './vf-demo-kit';

type OperationName = 'generate-items' | 'reset' | 'scroll' | 'random-scroll';

interface Operation {
  op: OperationName;
  /** Rows to generate, or the row to scroll to. */
  num: number;
  /** Go on with the next operation right away, without `delay`. */
  immediate: boolean;
  /** Pause after the operation, in ms. */
  delay: number;
}

const RANDOM_RUN_LENGTH = 100;
const MAX_DELAY = 400;
const IMMEDIATE_SHARE = 0.2;

/** A recorded run that once broke the autosize strategy, kept as a regression test. */
const RECORDED_RUN: Operation[] = [
  { op: 'reset', immediate: true, delay: 0, num: 0 },
  { op: 'scroll', immediate: true, delay: 3, num: 907 },
  { op: 'reset', immediate: true, delay: 9, num: 0 },
  { op: 'scroll', immediate: true, delay: 9, num: 753 },
  { op: 'random-scroll', immediate: true, delay: 5, num: 3470 },
  { op: 'reset', immediate: true, delay: 1, num: 0 },
  { op: 'random-scroll', immediate: true, delay: 6, num: 505 },
  { op: 'reset', immediate: false, delay: 0, num: 0 },
  { op: 'random-scroll', immediate: true, delay: 2, num: 4948 },
  { op: 'scroll', immediate: true, delay: 6, num: 505 },
  { op: 'scroll', immediate: false, delay: 8, num: 545 },
  { op: 'random-scroll', immediate: true, delay: 5, num: 3571 },
  { op: 'generate-items', immediate: true, delay: 9, num: 1934 },
  { op: 'generate-items', immediate: true, delay: 1, num: 1480 },
  { op: 'reset', immediate: false, delay: 3, num: 0 },
  { op: 'generate-items', immediate: true, delay: 5, num: 3049 },
  { op: 'scroll', immediate: true, delay: 2, num: 121 },
  { op: 'random-scroll', immediate: true, delay: 0, num: 984 },
  { op: 'generate-items', immediate: false, delay: 4, num: 4803 },
  { op: 'reset', immediate: true, delay: 1, num: 0 },
  { op: 'random-scroll', immediate: true, delay: 1, num: 293 },
  { op: 'generate-items', immediate: false, delay: 0, num: 4441 },
  { op: 'random-scroll', immediate: true, delay: 10, num: 3257 },
  { op: 'generate-items', immediate: true, delay: 6, num: 3981 },
  { op: 'random-scroll', immediate: false, delay: 9, num: 4796 },
  { op: 'scroll', immediate: false, delay: 8, num: 388 },
  { op: 'generate-items', immediate: true, delay: 7, num: 2050 },
  { op: 'random-scroll', immediate: true, delay: 7, num: 66 },
  { op: 'reset', immediate: false, delay: 1, num: 0 },
  { op: 'generate-items', immediate: false, delay: 9, num: 471 },
  { op: 'generate-items', immediate: true, delay: 7, num: 2204 },
  { op: 'scroll', immediate: true, delay: 1, num: 939 },
  { op: 'reset', immediate: true, delay: 0, num: 0 },
  { op: 'generate-items', immediate: false, delay: 9, num: 1000 },
  { op: 'scroll', immediate: false, delay: 9, num: 847 },
];

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const MONKEY_CODE = `@Component({
  imports: [
    RxVirtualScrollViewportComponent,
    RxVirtualFor,
    AutoSizeVirtualScrollStrategy,
  ],
  template: \`
    <rx-virtual-scroll-viewport autosize [tombstoneSize]="40">
      <div
        class="row"
        *rxVirtualFor="let item of items$; renderCallback: rendered$"
      >
        {{ item.title }}
      </div>
    </rx-virtual-scroll-viewport>
  \`,
})
export class MonkeyTestComponent {
  readonly items$ = new BehaviorSubject<DemoItem[]>(makeItems(1_000));
  // after each render: check that the rows touch, without gaps or overlaps
  readonly rendered$ = new Subject<DemoItem[]>();
  private readonly viewport = viewChild.required(
    RxVirtualScrollViewportComponent,
  );

  async run(operations: Operation[]) {
    for (const { op, num, immediate, delay } of operations) {
      if (op === 'generate-items') this.items$.next(makeItems(num));
      if (op === 'reset') this.items$.next([]);
      if (op === 'scroll' || op === 'random-scroll') {
        this.viewport().scrollToIndex(num);
      }
      if (!immediate) await new Promise((done) => setTimeout(done, delay));
    }
  }
}`;

function randomRun(length: number): Operation[] {
  const names: OperationName[] = [
    'generate-items',
    'random-scroll',
    'scroll',
    'reset',
  ];
  const run: Operation[] = [
    { op: 'generate-items', num: 1000, immediate: false, delay: MAX_DELAY },
  ];
  let count = 1000;
  for (let i = 0; i < length - 1; i++) {
    const op = names[Math.floor(Math.random() * names.length)];
    const immediate = Math.random() < IMMEDIATE_SHARE;
    const delay = Math.round(Math.random() * MAX_DELAY);
    let num = 0;
    if (op === 'generate-items') {
      num = count = Math.round(Math.random() * 5000);
    } else if (op === 'reset') {
      count = 0;
    } else if (op === 'random-scroll') {
      // may point past the end of the list on purpose
      num = Math.round(Math.random() * 5000);
    } else {
      num = Math.round(Math.random() * count);
    }
    run.push({ op, num, immediate, delay });
  }
  return run;
}

function describe({ op, num }: Operation): string {
  switch (op) {
    case 'generate-items':
      return `Generate ${num.toLocaleString('en-US')} rows`;
    case 'reset':
      return 'Empty the list';
    default:
      return `Scroll to row ${num.toLocaleString('en-US')}`;
  }
}

@Component({
  selector: 'rxa-virtual-for-monkey-test',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe,
    RxVirtualFor,
    RxVirtualScrollViewportComponent,
    AutoSizeVirtualScrollStrategy,
    CodeHighlightComponent,
    DocsLinkComponent,
  ],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-virtual-for"
      source="apps/demos/src/app/features/template/rx-virtual-for/virtual-rendering"
    />

    <h2>rxVirtualFor: autosize monkey test</h2>
    <p class="text-muted">
      Autosize is the hardest strategy to get right: a row's height is only
      known after it renders. This stress test fires {{ runLength }} random
      operations at the list, often with no pause between them: new data with up
      to 5,000 rows, an empty list, scrolls to random rows. Run it and watch the
      layout check: the rendered rows must always touch, with no gaps or
      overlaps.
    </p>

    <div class="card p-3 mb-3">
      <div class="vf-toolbar">
        @if (running()) {
          <button type="button" class="btn btn-sm btn-danger" (click)="stop()">
            Stop
          </button>
        } @else {
          <button
            type="button"
            class="btn btn-sm btn-primary"
            (click)="runRandom()"
          >
            Run monkey test
          </button>
        }
        <form
          class="vf-scroll-to"
          (submit)="$event.preventDefault(); generate(count.valueAsNumber)"
        >
          <label for="monkey-count">Rows</label>
          <span class="vf-scroll-to__row">
            <input
              #count
              id="monkey-count"
              class="rxa-demo-input"
              type="number"
              min="0"
              max="5000"
              value="1000"
              [disabled]="running()"
            />
            <button
              type="submit"
              class="btn btn-sm btn-outline-primary"
              [disabled]="running()"
            >
              Generate
            </button>
          </span>
        </form>
        <div class="actions">
          <button
            type="button"
            class="btn btn-sm btn-outline-secondary"
            [disabled]="running()"
            (click)="items$.next([])"
          >
            Empty the list
          </button>
          <button
            type="button"
            class="btn btn-sm btn-outline-secondary"
            [disabled]="running()"
            (click)="scrollTo(100)"
          >
            Scroll to row 100
          </button>
        </div>
      </div>

      <details class="script">
        <summary>Replay a script</summary>
        <label class="script__label" for="monkey-script">
          Operations as JSON. A random run writes its script here, so a run that
          fails can be replayed.
        </label>
        <textarea
          id="monkey-script"
          class="rxa-demo-input script__text"
          rows="6"
          spellcheck="false"
          [value]="script()"
          (change)="script.set($any($event.target).value)"
        ></textarea>
        <div class="script__actions">
          <button
            type="button"
            class="btn btn-sm btn-outline-primary"
            [disabled]="running()"
            (click)="runScript()"
            aria-label="Run script"
          >
            Run script
          </button>
          @if (scriptError()) {
            <span class="script__error" role="alert">{{ scriptError() }}</span>
          }
        </div>
      </details>

      <dl class="vf-stats">
        <div class="rxa-stat">
          <dt>Operations</dt>
          <dd>
            {{ done() }} <small>of {{ total() }}</small>
          </dd>
        </div>
        <div class="rxa-stat">
          <dt>Last operation</dt>
          <dd class="last-op">{{ lastOperation() }}</dd>
        </div>
        <div class="rxa-stat">
          <dt>Rows in the source</dt>
          <dd>{{ rowCount() | number }}</dd>
        </div>
        <div
          class="rxa-stat layout"
          [class.layout--ok]="layoutOk()"
          [class.layout--bad]="!layoutOk()"
        >
          <dt>Layout check</dt>
          <dd role="status">{{ layoutCheck() }}</dd>
        </div>
      </dl>

      <div class="rxa-viewport-card list">
        <rx-virtual-scroll-viewport autosize [tombstoneSize]="40">
          <div
            class="vrow vrow--auto"
            *rxVirtualFor="let item of items$; renderCallback: rendered$"
          >
            <span class="vrow__id">#{{ item.id }}</span>
            <span class="vrow__title">{{ item.title }}</span>
            @if (item.note) {
              <span class="vrow__body">{{ item.body }}</span>
            }
          </div>
        </rx-virtual-scroll-viewport>
      </div>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="monkey-test.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    VF_DEMO_STYLES,
    `
      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
      }
      .script {
        margin-bottom: 0.25rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-2);
      }
      .script summary {
        display: flex;
        align-items: center;
        min-height: 32px;
        padding: 0.25rem 0.75rem;
        font-size: 0.85rem;
        font-weight: 600;
        cursor: pointer;
        border-radius: var(--rxa-radius-sm);
      }
      .script summary:focus-visible {
        outline: 2px solid var(--rxa-brand-text);
        outline-offset: 1px;
      }
      .script__label {
        display: block;
        padding: 0 0.75rem 0.4rem;
        font-size: 0.8125rem;
        color: var(--rxa-text-muted);
      }
      .script__text {
        display: block;
        box-sizing: border-box;
        width: calc(100% - 1.5rem);
        margin: 0 0.75rem;
        resize: vertical;
        font-family: var(--rxa-mono);
        font-size: 0.75rem;
      }
      .script__actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem;
        padding: 0.5rem 0.75rem 0.75rem;
      }
      .script__error {
        font-size: 0.8125rem;
        color: var(--rxa-danger);
      }
      .last-op {
        font-size: 0.9rem;
      }
      .layout--ok {
        background: var(--rxa-success-bg);
      }
      .layout--ok dd {
        color: var(--rxa-success);
      }
      .layout--bad {
        background: var(--rxa-danger-bg);
      }
      .layout--bad dd {
        color: var(--rxa-danger);
      }
      .layout dd {
        font-size: 0.9rem;
      }
      .list {
        position: relative;
        height: 400px;
      }
    `,
  ],
})
export class VirtualForMonkeyTestComponent {
  protected readonly exampleCode = MONKEY_CODE;
  protected readonly runLength = RANDOM_RUN_LENGTH;

  protected readonly items$ = new BehaviorSubject<DemoItem[]>(makeItems(1000));
  protected readonly rendered$ = new Subject<DemoItem[]>();

  protected readonly running = signal(false);
  protected readonly done = signal(0);
  protected readonly total = signal(0);
  protected readonly lastOperation = signal('None yet');
  protected readonly rowCount = signal(1000);
  protected readonly layoutOk = signal(true);
  protected readonly layoutCheck = signal('Not checked yet');
  protected readonly script = signal(JSON.stringify(RECORDED_RUN, null, 2));
  protected readonly scriptError = signal('');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly viewport = viewChild.required(
    RxVirtualScrollViewportComponent,
  );
  /** Bumped by "Stop" and on destroy, ends the running loop. */
  private runId = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.runId++);
    rxEffects(({ register }) => {
      register(this.items$, (items) => this.rowCount.set(items.length));
      // once the renders settle, check the rows for gaps and overlaps
      register(this.rendered$.pipe(debounceTime(150)), () =>
        this.checkLayout(),
      );
    });
  }

  generate(count: number): void {
    if (!Number.isNaN(count)) {
      this.items$.next(
        makeItems(Math.min(Math.max(Math.round(count), 0), 5000)),
      );
    }
  }

  scrollTo(index: number): void {
    this.viewport().scrollToIndex(index);
  }

  runRandom(): void {
    const run = randomRun(RANDOM_RUN_LENGTH);
    this.script.set(JSON.stringify(run, null, 2));
    void this.run(run);
  }

  runScript(): void {
    try {
      const run = JSON.parse(this.script()) as Operation[];
      if (!Array.isArray(run)) {
        throw new Error('not an array');
      }
      this.scriptError.set('');
      void this.run(run);
    } catch {
      this.scriptError.set('The script is not a JSON array of operations.');
    }
  }

  stop(): void {
    this.runId++;
    this.running.set(false);
  }

  private async run(operations: Operation[]): Promise<void> {
    const id = ++this.runId;
    this.running.set(true);
    this.done.set(0);
    this.total.set(operations.length);
    for (const operation of operations) {
      if (id !== this.runId) {
        return;
      }
      const { op, num, immediate, delay } = operation;
      if (op === 'generate-items') {
        this.items$.next(makeItems(num));
      } else if (op === 'reset') {
        this.items$.next([]);
      } else {
        this.scrollTo(num);
      }
      this.done.update((done) => done + 1);
      this.lastOperation.set(describe(operation));
      if (!immediate) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
    if (id === this.runId) {
      this.running.set(false);
    }
  }

  /** The rendered rows, sorted by position, must touch each other. */
  private checkLayout(): void {
    const rows = [
      ...this.host.nativeElement.querySelectorAll<HTMLElement>('.vrow'),
    ]
      .map((row) => ({ row, rect: row.getBoundingClientRect() }))
      .sort((a, b) => a.rect.top - b.rect.top);
    for (let i = 1; i < rows.length; i++) {
      const gap = rows[i].rect.top - rows[i - 1].rect.bottom;
      if (Math.abs(gap) > 1) {
        const id = rows[i - 1].row.querySelector('.vrow__id')?.textContent;
        this.layoutOk.set(false);
        this.layoutCheck.set(
          `${gap > 0 ? 'Gap' : 'Overlap'} of ${Math.round(Math.abs(gap))}px after row ${id}`,
        );
        return;
      }
    }
    this.layoutOk.set(true);
    this.layoutCheck.set(
      rows.length ? `${rows.length} rows, no gaps` : 'Empty list',
    );
  }
}
