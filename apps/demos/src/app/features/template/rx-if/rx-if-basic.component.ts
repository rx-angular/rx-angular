import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  signal,
  viewChild,
} from '@angular/core';
import { RxStrategyNames } from '@rx-angular/cdk/render-strategies';
import { rxEffects } from '@rx-angular/state/effects';
import { RxFor } from '@rx-angular/template/for';
import { RxIf } from '@rx-angular/template/if';
import { BehaviorSubject, Subject } from 'rxjs';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';

const RESULT_COUNT = 150;
const RESULT_COST_MS = 4;

const STRATEGIES: { name: RxStrategyNames<string>; hint: string }[] = [
  { name: 'immediate', hint: 'Highest priority: runs before the results' },
  { name: 'userBlocking', hint: 'High priority: runs before the results' },
  { name: 'normal', hint: 'Same priority as the results: waits its turn' },
  { name: 'low', hint: 'Lower priority: waits for the results' },
  { name: 'idle', hint: 'Lowest priority: waits until nothing else runs' },
];

interface LogEntry {
  id: number;
  value: boolean;
  after: number;
  strategy: string;
  focused: string;
}

interface Result {
  id: number;
}

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const RX_IF_BASIC_CODE = `@Component({
  imports: [RxIf, RxFor, ResultComponent],
  template: \`
    <button #toggle (click)="toggleFilters()">Filters</button>

    <form
      *rxIf="open(); strategy: 'userBlocking'; renderCallback: filtersRendered"
    >
      <input #search placeholder="Search" />
    </form>

    <app-result *rxFor="let result of results$; strategy: 'normal'" />
  \`,
})
export class SearchComponent {
  readonly open = signal(false);
  readonly results$ = new BehaviorSubject<Result[]>([]);
  // Emits true once the form is in the DOM, false once it is removed.
  readonly filtersRendered = new Subject<boolean>();
  private readonly search = viewChild<ElementRef>('search');
  private readonly toggle = viewChild.required<ElementRef>('toggle');

  constructor() {
    this.filtersRendered.pipe(takeUntilDestroyed()).subscribe((shown) => {
      const target = shown ? this.search() : this.toggle();
      target?.nativeElement.focus();
    });
  }

  toggleFilters() {
    this.open.set(!this.open());
    if (this.open()) {
      // 150 heavy results queue up on 'normal' at the same moment.
      this.results$.next(loadResults());
    }
  }
}`;

/** Blocks the main thread for `ms`, like an expensive result row would. */
function burn(ms: number): void {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    // busy wait on purpose
  }
}

/** A deliberately expensive result tile: creating one costs ~4 ms. */
@Component({
  selector: 'rxa-heavy-result',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ``,
  host: { class: 'heavy-result' },
  styles: [
    `
      :host {
        display: block;
        aspect-ratio: 1;
        border-radius: 3px;
        background: var(--rxa-accent);
        opacity: 0.55;
      }
    `,
  ],
})
export class HeavyResultComponent {
  constructor() {
    burn(RESULT_COST_MS);
  }
}

@Component({
  selector: 'rxa-rx-if-poc',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RxIf,
    RxFor,
    HeavyResultComponent,
    DocsLinkComponent,
    CodeHighlightComponent,
  ],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-if"
      source="apps/demos/src/app/features/template/rx-if"
    />

    <h2>rxIf: strategy and renderCallback</h2>
    <p class="text-muted">
      Opening the filters also starts rendering {{ resultCount }} heavy results
      on the <code>normal</code> strategy. The <code>strategy</code> of
      <code>*rxIf</code> decides whether the filters jump that queue. Its
      <code>renderCallback</code> emits once the form is in the DOM, and the
      demo uses it to move focus into the search field.
    </p>

    <div class="card p-3 mb-3">
      <div class="strategies" role="group" aria-label="Strategy of *rxIf">
        <span class="strategies__label">*rxIf strategy</span>
        @for (s of strategies; track s.name) {
          <button
            class="btn btn-sm"
            [class.btn-secondary]="strategy() === s.name"
            [class.btn-outline-secondary]="strategy() !== s.name"
            [attr.aria-pressed]="strategy() === s.name"
            (click)="strategy.set(s.name)"
          >
            {{ s.name }}
          </button>
        }
      </div>
      <p class="hint">{{ hintFor(strategy()) }}</p>

      <button
        #toggle
        class="btn btn-primary"
        [attr.aria-expanded]="open()"
        aria-controls="rx-if-filters"
        (click)="toggleFilters()"
      >
        {{ open() ? 'Close filters' : 'Open filters' }}
      </button>

      <div class="stage">
        <div class="filters-slot" id="rx-if-filters">
          <form
            class="filters"
            *rxIf="
              open();
              strategy: strategy();
              renderCallback: filtersRendered;
              else: closed
            "
            (submit)="$event.preventDefault()"
          >
            <label class="field">
              <span>Search</span>
              <input
                #search
                class="rxa-demo-input"
                type="search"
                placeholder="Product name"
              />
            </label>
            <label class="check">
              <input type="checkbox" checked /> In stock only
            </label>
            <label class="check"> <input type="checkbox" /> On sale </label>
          </form>
          <ng-template #closed>
            <p class="closed text-muted">The filters are closed.</p>
          </ng-template>
        </div>

        <div class="results-box">
          <p class="small text-muted mb-0">
            Results: <code>*rxFor</code> on <code>normal</code>
          </p>
          <div class="results" #results>
            <rxa-heavy-result
              *rxFor="let result of results$; strategy: 'normal'; trackBy: 'id'"
            />
          </div>
          <p class="small text-muted mb-0" #count>
            0 / {{ resultCount }} results rendered
          </p>
        </div>
      </div>

      <h3 class="step">renderCallback log</h3>
      @if (log().length) {
        <ol class="log" reversed>
          @for (entry of log(); track entry.id) {
            <li>
              <code>{{ entry.value }}</code>
              after <strong>{{ entry.after }} ms</strong> with
              <code>{{ entry.strategy }}</code
              >: {{ entry.focused }}
            </li>
          }
        </ol>
      } @else {
        <p class="text-muted small mb-0">
          Open the filters with <code>userBlocking</code>, then with
          <code>low</code>. Compare how long the form takes to appear.
        </p>
      }
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="search.component.ts" [code]="exampleCode" />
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
      .strategies {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.35rem;
      }
      .strategies__label {
        font-size: 0.85rem;
        color: var(--rxa-text-muted);
        margin-right: 0.15rem;
      }
      .hint {
        margin: 0.4rem 0 0.75rem;
        font-size: 0.85rem;
        color: var(--rxa-text-muted);
      }
      .stage {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 0.75rem;
        margin: 0.75rem 0;
      }
      @media (min-width: 640px) {
        .stage {
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
        }
      }
      .filters-slot {
        min-height: 9.5rem;
        padding: 0.75rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-2);
      }
      .filters {
        display: grid;
        gap: 0.5rem;
      }
      .field {
        display: grid;
        gap: 0.25rem;
        margin: 0;
        font-size: 0.85rem;
        font-weight: 600;
      }
      .field input {
        box-sizing: border-box;
        width: 100%;
        min-width: 0;
      }
      .check {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        margin: 0;
        font-size: 0.875rem;
        cursor: pointer;
      }
      .check input {
        width: 1rem;
        height: 1rem;
        accent-color: var(--rxa-brand);
      }
      .closed {
        margin: 0;
        font-size: 0.875rem;
      }
      .results-box {
        display: grid;
        gap: 0.4rem;
        min-width: 0;
      }
      .results {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(12px, 1fr));
        align-content: start;
        gap: 3px;
        height: 7.5rem;
        overflow: auto;
        padding: 0.4rem;
        border: 1px dashed var(--rxa-border-strong);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface);
      }
      .results:empty::before {
        content: 'The results appear here when you open the filters.';
        grid-column: 1 / -1;
        align-self: center;
        text-align: center;
        font-size: 0.8rem;
        color: var(--rxa-text-muted);
      }
      .step {
        margin: 0 0 0.4rem;
        font-size: 0.95rem;
        font-weight: 600;
      }
      .log {
        margin: 0;
        padding-left: 1.5rem;
        font-size: 0.875rem;
        font-variant-numeric: tabular-nums;
      }
      .log li + li {
        margin-top: 0.2rem;
      }
    `,
  ],
})
export class RxIfBasicComponent {
  protected readonly exampleCode = RX_IF_BASIC_CODE;
  protected readonly strategies = STRATEGIES;
  protected readonly resultCount = RESULT_COUNT;

  protected readonly strategy = signal<RxStrategyNames<string>>('userBlocking');
  protected readonly open = signal(false);
  protected readonly log = signal<LogEntry[]>([]);
  protected readonly filtersRendered = new Subject<boolean>();
  protected readonly results$ = new BehaviorSubject<Result[]>([]);

  private readonly search = viewChild<ElementRef<HTMLInputElement>>('search');
  private readonly toggle =
    viewChild.required<ElementRef<HTMLButtonElement>>('toggle');
  private readonly resultsBox =
    viewChild.required<ElementRef<HTMLElement>>('results');
  private readonly count = viewChild.required<ElementRef<HTMLElement>>('count');

  private toggledAt = 0;
  private toggledWith = '';
  /** Set by a click, so the first render on page load moves no focus. */
  private pending = false;
  private nextId = 0;
  private run = 0;

  constructor() {
    rxEffects(({ register }) =>
      register(this.filtersRendered, (shown) => {
        if (!this.pending) {
          return;
        }
        this.pending = false;
        const after = Math.round(performance.now() - this.toggledAt);
        const target = shown ? this.search() : this.toggle();
        target?.nativeElement.focus();
        this.log.update((log) =>
          [
            {
              id: ++this.nextId,
              value: shown,
              after,
              strategy: this.toggledWith,
              focused: shown
                ? 'focus moved to the search field'
                : 'focus moved back to the button',
            },
            ...log,
          ].slice(0, 5),
        );
      }),
    );
  }

  protected hintFor(name: string): string {
    return STRATEGIES.find((s) => s.name === name)?.hint ?? '';
  }

  protected toggleFilters(): void {
    this.toggledAt = performance.now();
    this.toggledWith = this.strategy();
    this.pending = true;
    const opening = !this.open();
    this.open.set(opening);
    if (opening) {
      // New ids, so every opening renders a fresh set of results.
      const run = ++this.run;
      this.results$.next(
        Array.from({ length: RESULT_COUNT }, (_, i) => ({
          id: run * RESULT_COUNT + i,
        })),
      );
      this.watchResults();
    }
  }

  /** Updates the result counter until rxFor has rendered every result. */
  private watchResults(): void {
    const box = this.resultsBox().nativeElement;
    const countEl = this.count().nativeElement;
    const total = this.results$.value.length;
    const tick = () => {
      const rendered = Math.min(box.childElementCount, total);
      countEl.textContent = `${rendered} / ${RESULT_COUNT} results rendered`;
      if (rendered < total || box.childElementCount > total) {
        setTimeout(tick, 50);
      }
    };
    tick();
  }
}
