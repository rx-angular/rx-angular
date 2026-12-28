import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { rxEffects } from '@rx-angular/state/effects';
import {
  AutoSizeVirtualScrollStrategy,
  DynamicSizeVirtualScrollStrategy,
  FixedSizeVirtualScrollStrategy,
  ListRange,
  RxVirtualFor,
  RxVirtualScrollViewportComponent,
} from '@rx-angular/template/virtual-scrolling';
import { EMPTY, interval, Subject, switchMap } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import { makeRows, patchRows, Row, ROW_COUNT } from './rows';

type Strategy = 'fixed' | 'dynamic' | 'autosize';

const STRATEGIES: { id: Strategy; label: string }[] = [
  { id: 'fixed', label: 'Fixed size' },
  { id: 'dynamic', label: 'Dynamic size' },
  { id: 'autosize', label: 'Autosize' },
];

/** How often the live updates patch the list, in ms. */
const LIVE_INTERVAL = 150;

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const ESSENTIALS_CODE = `@Component({
  imports: [
    RxVirtualScrollViewportComponent, // the viewport
    RxVirtualFor, // the view repeater
    FixedSizeVirtualScrollStrategy, // [itemSize]
    DynamicSizeVirtualScrollStrategy, // [dynamic]
    AutoSizeVirtualScrollStrategy, // autosize
  ],
  template: \`
    <!-- exactly one strategy per viewport: [itemSize], [dynamic] or autosize -->
    <rx-virtual-scroll-viewport
      [dynamic]="rowSize"
      (viewRange)="viewRange.set($event)"
      (visibleRange)="visibleRange.set($event)"
      (scrolledIndexChange)="scrolledIndex.set($event)"
    >
      <div
        class="row"
        *rxVirtualFor="
          let row of rows;
          trackBy: 'id';
          renderCallback: rendered$
        "
      >
        #{{ row.id }} {{ row.label }} {{ row.value }}
      </div>
    </rx-virtual-scroll-viewport>
  \`,
})
export class EssentialsComponent {
  // 10,000 rows, only the visible ones (plus a runway) are rendered
  readonly rows = signal<Row[]>(makeRows(10_000));
  // [dynamic]: the size of every row is known up front
  readonly rowSize = (row: Row) => (row.note ? 64 : 40);
  readonly rendered$ = new Subject<Row[]>();
  private readonly viewport = viewChild.required(
    RxVirtualScrollViewportComponent,
  );

  scrollTo(index: number) {
    this.viewport().scrollToIndex(index);
  }

  // live updates replace a few row objects, trackBy: 'id' keeps their DOM nodes
  patch(indexes: number[]) {
    this.rows.update((rows) => {
      const next = rows.slice();
      for (const i of indexes) {
        next[i] = { ...next[i], value: next[i].value + Math.random() - 0.5 };
      }
      return next;
    });
  }
}`;

const HINTS: Record<Strategy, string> = {
  fixed: 'every row is 40px tall, so notes are hidden.',
  dynamic: 'rowSize(row) returns 64px for rows with a note, 40px otherwise.',
  autosize: 'rows are measured as they render, long notes wrap freely.',
};

const DIRECTIVES: Record<Strategy, string> = {
  fixed: '[itemSize]="40"',
  dynamic: '[dynamic]="rowSize"',
  autosize: 'autosize',
};

@Component({
  selector: 'rxa-virtual-for-essentials',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DocsLinkComponent,
    CodeHighlightComponent,
    NgTemplateOutlet,
    RxVirtualScrollViewportComponent,
    RxVirtualFor,
    FixedSizeVirtualScrollStrategy,
    DynamicSizeVirtualScrollStrategy,
    AutoSizeVirtualScrollStrategy,
  ],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-virtual-for"
      source="apps/demos/src/app/features/template/rx-virtual-for/essentials"
    />

    <h2>rxVirtualFor: 10,000 rows, three scroll strategies</h2>
    <p class="text-muted">
      {{ rowCount }} rows, but <code>*rxVirtualFor</code> only renders the ones
      in view, positioned by the viewport's scroll strategy. Scroll, switch
      strategies or turn on live updates and watch the DOM stay small.
    </p>

    <div class="card p-3 mb-3">
      <div class="toolbar">
        <div class="segmented" role="group" aria-label="Scroll strategy">
          @for (option of strategies; track option.id) {
            <button
              type="button"
              [class.active]="strategy() === option.id"
              [attr.aria-pressed]="strategy() === option.id"
              (click)="selectStrategy(option.id)"
            >
              {{ option.label }}
            </button>
          }
        </div>

        <form
          class="scroll-to"
          (submit)="$event.preventDefault(); scrollTo(target.valueAsNumber)"
        >
          <input
            #target
            aria-label="Row index"
            class="rxa-demo-input"
            type="number"
            min="0"
            [max]="maxIndex"
            value="5000"
          />
          <button type="submit" class="btn btn-sm btn-outline-primary">
            Scroll to
          </button>
        </form>

        <button
          type="button"
          class="btn btn-sm live"
          [class.btn-primary]="live()"
          [class.btn-outline-primary]="!live()"
          [attr.aria-pressed]="live()"
          (click)="live.set(!live())"
        >
          <span class="live__dot" aria-hidden="true"></span>
          {{ live() ? 'Stop live updates' : 'Live updates' }}
        </button>
      </div>

      <p class="hint">
        <code>{{ directives[strategy()] }}</code
        >: {{ hints[strategy()] }}
      </p>

      <div class="rxa-viewport-card list">
        @switch (strategy()) {
          @case ('fixed') {
            <rx-virtual-scroll-viewport
              [itemSize]="40"
              [initialScrollIndex]="startIndex"
              (viewRange)="viewRange.set($event)"
              (visibleRange)="visibleRange.set($event)"
              (scrolledIndexChange)="scrolledIndex.set($event)"
            >
              <div
                class="vrow vrow--fixed"
                [class.flash]="row.flash"
                *rxVirtualFor="
                  let row of rows;
                  trackBy: 'id';
                  renderCallback: rendered$
                "
              >
                <ng-container
                  *ngTemplateOutlet="rowContent; context: { $implicit: row }"
                />
              </div>
            </rx-virtual-scroll-viewport>
          }
          @case ('dynamic') {
            <rx-virtual-scroll-viewport
              [dynamic]="rowSize"
              [initialScrollIndex]="startIndex"
              (viewRange)="viewRange.set($event)"
              (visibleRange)="visibleRange.set($event)"
              (scrolledIndexChange)="scrolledIndex.set($event)"
            >
              <div
                class="vrow vrow--dynamic"
                [class.vrow--tall]="row.note"
                [class.flash]="row.flash"
                *rxVirtualFor="
                  let row of rows;
                  trackBy: 'id';
                  renderCallback: rendered$
                "
              >
                <ng-container
                  *ngTemplateOutlet="
                    rowContent;
                    context: { $implicit: row, note: true }
                  "
                />
              </div>
            </rx-virtual-scroll-viewport>
          }
          @case ('autosize') {
            <rx-virtual-scroll-viewport
              autosize
              [initialScrollIndex]="startIndex"
              (viewRange)="viewRange.set($event)"
              (visibleRange)="visibleRange.set($event)"
              (scrolledIndexChange)="scrolledIndex.set($event)"
            >
              <div
                class="vrow vrow--auto"
                [class.flash]="row.flash"
                *rxVirtualFor="
                  let row of rows;
                  trackBy: 'id';
                  renderCallback: rendered$
                "
              >
                <ng-container
                  *ngTemplateOutlet="
                    rowContent;
                    context: { $implicit: row, note: true }
                  "
                />
              </div>
            </rx-virtual-scroll-viewport>
          }
        }
      </div>

      <dl class="stats">
        <div class="rxa-stat stat--accent">
          <dt>Rows in the DOM</dt>
          <dd>
            {{ domRows() }} <small>of {{ rowCount }}</small>
          </dd>
        </div>
        <div class="rxa-stat">
          <dt><code>visibleRange</code></dt>
          <dd>{{ formatRange(visibleRange()) }}</dd>
        </div>
        <div class="rxa-stat">
          <dt><code>viewRange</code></dt>
          <dd>{{ formatRange(viewRange()) }}</dd>
        </div>
        <div class="rxa-stat">
          <dt>
            <code>scrolledIndex<wbr />Change</code>
          </dt>
          <dd>{{ scrolledIndex() }}</dd>
        </div>
      </dl>
    </div>

    <ng-template #rowContent let-row let-note="note">
      <span class="vrow__id">#{{ row.id }}</span>
      <span class="vrow__label">{{ row.label }}</span>
      <span
        class="vrow__value"
        [attr.data-trend]="row.delta > 0 ? 'up' : row.delta < 0 ? 'down' : null"
      >
        {{ row.value.toFixed(2) }}
        <span class="vrow__arrow" aria-hidden="true">{{
          row.delta > 0 ? '▲' : row.delta < 0 ? '▼' : ''
        }}</span>
      </span>
      @if (note && row.note) {
        <span class="vrow__note">{{ row.note }}</span>
      }
    </ng-template>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="essentials.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      /* --- controls ------------------------------------------------------ */
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem 0.75rem;
      }
      .segmented {
        display: inline-flex;
        padding: 3px;
        gap: 2px;
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-3);
        border: 1px solid var(--rxa-border);
      }
      .segmented button {
        font: inherit;
        font-size: 0.8rem;
        font-weight: 600;
        padding: 0.3rem 0.7rem;
        border: 0;
        border-radius: calc(var(--rxa-radius-sm) - 2px);
        background: transparent;
        color: var(--rxa-text-muted);
        cursor: pointer;
        white-space: nowrap;
      }
      .segmented button:hover {
        color: var(--rxa-text);
      }
      .segmented button.active {
        background: var(--rxa-surface);
        color: var(--rxa-brand-text);
        box-shadow: var(--rxa-shadow-sm);
      }
      .segmented button:focus-visible {
        outline: 2px solid var(--rxa-brand);
        outline-offset: 1px;
      }
      .scroll-to {
        display: inline-flex;
        gap: 0.4rem;
        margin: 0;
      }
      .scroll-to input {
        width: 5.5rem;
        padding: 0.3rem 0.5rem;
        font-size: 0.85rem;
      }
      .live__dot {
        width: 0.5rem;
        height: 0.5rem;
        border-radius: 50%;
        background: currentColor;
        opacity: 0.45;
      }
      .live[aria-pressed='true'] .live__dot {
        opacity: 1;
        animation: pulse 1s ease-in-out infinite;
      }
      @keyframes pulse {
        50% {
          opacity: 0.3;
        }
      }
      .hint {
        margin: 0.6rem 0;
        font-size: 0.85rem;
        color: var(--rxa-text-muted);
      }

      /* --- the list ------------------------------------------------------ */
      .list {
        position: relative;
        height: 360px;
      }
      rx-virtual-scroll-viewport {
        height: 100%;
      }
      .vrow {
        left: 0;
        width: 100%;
        box-sizing: border-box;
        display: grid;
        grid-template-columns: 3.75rem minmax(0, 1fr) auto;
        grid-template-areas:
          'id label value'
          'id note note';
        align-content: center;
        column-gap: 0.75rem;
        padding: 0 0.85rem;
        border-bottom: 1px solid var(--rxa-border);
        background: var(--rxa-surface);
        color: var(--rxa-text);
        font-size: 0.875rem;
        transition: background-color 0.8s ease;
      }
      .vrow.flash {
        background: var(--rxa-warn-bg);
        transition: none;
      }
      .vrow--fixed,
      .vrow--dynamic {
        height: 40px;
        overflow: hidden;
      }
      .vrow--dynamic.vrow--tall {
        height: 64px;
      }
      .vrow--auto {
        min-height: 40px;
        padding-block: 0.55rem;
      }
      .vrow__id {
        grid-area: id;
        align-self: start;
        line-height: 1.5rem;
        font-family: var(--rxa-mono);
        font-size: 0.78rem;
        color: var(--rxa-text-muted);
        font-variant-numeric: tabular-nums;
      }
      .vrow__label {
        grid-area: label;
        line-height: 1.5rem;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        font-weight: 600;
      }
      .vrow__value {
        grid-area: value;
        line-height: 1.5rem;
        font-family: var(--rxa-mono);
        font-size: 0.82rem;
        font-variant-numeric: tabular-nums;
      }
      .vrow__value[data-trend='up'] {
        color: var(--rxa-success);
      }
      .vrow__value[data-trend='down'] {
        color: var(--rxa-danger);
      }
      .vrow__arrow {
        display: inline-block;
        width: 0.8em;
        font-size: 0.7rem;
      }
      .vrow__note {
        grid-area: note;
        font-size: 0.8rem;
        line-height: 1.25rem;
        color: var(--rxa-text-muted);
      }
      .vrow--dynamic .vrow__note {
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
      }

      /* --- stats --------------------------------------------------------- */
      .stats {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
        gap: 0.5rem;
        margin: 0.75rem 0 0;
      }
      .stats .rxa-stat {
        min-width: 0;
      }
      .stats dt {
        font-size: 0.72rem;
        font-weight: 600;
        color: var(--rxa-text-muted);
        overflow-wrap: break-word;
      }
      .stats dt code {
        font-size: inherit;
      }
      .stats dd small {
        font-size: 0.75rem;
        font-weight: 600;
        color: var(--rxa-text-muted);
      }
      .stats dd {
        margin: 0;
        font-size: 1rem;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
      }
      .stat--accent {
        border-color: var(--rxa-brand);
      }
      .stat--accent dd {
        color: var(--rxa-brand-text);
      }
    `,
  ],
})
export class VirtualForEssentialsComponent {
  protected readonly exampleCode = ESSENTIALS_CODE;
  protected readonly strategies = STRATEGIES;
  protected readonly hints = HINTS;
  protected readonly directives = DIRECTIVES;
  protected readonly rowCount = ROW_COUNT.toLocaleString('en-US');
  protected readonly maxIndex = ROW_COUNT - 1;

  protected readonly rows = signal<Row[]>(makeRows(ROW_COUNT));
  /** [dynamic]: the size of a row is known from its data. */
  protected readonly rowSize = (row: Row) => (row.note ? 64 : 40);
  protected readonly rendered$ = new Subject<Row[]>();

  protected readonly strategy = signal<Strategy>('fixed');
  /** Where a freshly switched viewport starts, so switching keeps the place. */
  protected startIndex = 0;
  protected readonly live = signal(false);

  protected readonly viewRange = signal<ListRange>({ start: 0, end: 0 });
  protected readonly visibleRange = signal<ListRange>({ start: 0, end: 0 });
  protected readonly scrolledIndex = signal(0);
  protected readonly domRows = signal(0);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly viewport = viewChild(RxVirtualScrollViewportComponent);
  /** The rows highlighted by the last patch, cleared by the next one. */
  private flashed: number[] = [];

  constructor() {
    rxEffects(({ register }) => {
      // The DOM, not the data: count the row elements once a render finished.
      register(this.rendered$, () =>
        this.domRows.set(
          this.host.nativeElement.querySelectorAll('.vrow').length,
        ),
      );
      register(
        toObservable(this.live).pipe(
          switchMap((live) => (live ? interval(LIVE_INTERVAL) : EMPTY)),
        ),
        () => this.patch(),
      );
    });
  }

  selectStrategy(strategy: Strategy): void {
    if (strategy === this.strategy()) {
      return;
    }
    this.startIndex = this.scrolledIndex();
    this.strategy.set(strategy);
  }

  scrollTo(index: number): void {
    if (Number.isNaN(index)) {
      return;
    }
    const clamped = Math.min(Math.max(Math.round(index), 0), ROW_COUNT - 1);
    this.viewport()?.scrollToIndex(clamped);
  }

  protected formatRange({ start, end }: ListRange): string {
    return end > start ? `${start}–${end - 1}` : '–';
  }

  /** Patches a few visible rows and a handful of random ones elsewhere. */
  private patch(): void {
    const { start, end } = this.visibleRange();
    const indexes = new Set<number>();
    for (let i = 0; i < 2 && end > start; i++) {
      indexes.add(start + Math.floor(Math.random() * (end - start)));
    }
    for (let i = 0; i < 12; i++) {
      indexes.add(Math.floor(Math.random() * ROW_COUNT));
    }
    const previous = this.flashed;
    this.flashed = [...indexes];
    this.rows.update((rows) => patchRows(rows, indexes, previous));
  }
}
