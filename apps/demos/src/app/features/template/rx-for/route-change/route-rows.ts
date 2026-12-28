import {
  ChangeDetectionStrategy,
  Component,
  Injectable,
  input,
  signal,
} from '@angular/core';

export type ListRoute = 'native' | 'rx-for';

export interface Row {
  id: number;
  /** Position shown in the list, from 1. */
  number: number;
  name: string;
  status: 'open' | 'paid' | 'late';
  amount: number;
  /** Due date, in ms since the epoch. */
  due: number;
}

export interface RouteResult {
  rows: number;
  /** Click until the first frame that shows the route. */
  shown: number;
  /** Click until every row is in the DOM. */
  done: number;
  /** The longest gap between two frames while it rendered. */
  longestFrame: number;
}

const NAMES = [
  'Northwind Traders',
  'Blue Harbor Studio',
  'Kestrel Logistics',
  'Maple & Pine Bakery',
  'Orbit Bikes',
  'Lumen Dental Care',
  'Fjord Outdoor Gear',
  'Copperleaf Books',
];
const STATUSES: Row['status'][] = ['open', 'paid', 'late'];

const DAY_ONE = Date.UTC(2026, 0, 5);
let nextId = 0;

/** Every call returns new rows with new ids, like a fresh request. */
export function createRows(count: number): Row[] {
  return Array.from({ length: count }, (_, i) => ({
    id: nextId++,
    number: i + 1,
    name: NAMES[i % NAMES.length],
    status: STATUSES[(i * 7) % STATUSES.length],
    amount: ((i * 7919) % 90000) / 100 + 10,
    due: DAY_ONE + ((i * 37) % 120) * 86_400_000,
  }));
}

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'EUR',
});
const date = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/** One invoice row. Both routes render the same component. */
@Component({
  selector: 'rxa-invoice-row',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="id">{{ row().number }}</span>
    <span class="avatar" aria-hidden="true">{{ initials() }}</span>
    <span class="who">
      <span class="name">{{ row().name }}</span>
      <span class="meta"
        >INV-{{ row().number + 1000 }} · due {{ dueDate() }}</span
      >
    </span>
    <span class="status" [attr.data-status]="row().status">{{
      row().status
    }}</span>
    <span class="amount">{{ amount() }}</span>
  `,
  styles: [
    `
      :host {
        display: grid;
        grid-template-columns: 2.75rem 1.75rem minmax(0, 1fr) 3.25rem 5.25rem;
        align-items: center;
        gap: 0.5rem;
        padding: 0.3rem 0.6rem;
        border-bottom: 1px solid var(--rxa-border);
        font-size: 0.85rem;
        /* Lets the browser skip layout and paint of rows out of view. */
        content-visibility: auto;
        contain-intrinsic-size: auto 2.75rem;
      }
      .avatar {
        display: inline-grid;
        place-items: center;
        width: 1.75rem;
        height: 1.75rem;
        border-radius: 50%;
        font-size: 0.7rem;
        font-weight: 700;
        color: var(--rxa-brand-text);
        background: rgba(var(--rxa-brand-rgb), 0.08);
      }
      .who {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      .meta {
        font-size: 0.75rem;
        color: var(--rxa-text-muted);
      }
      .id,
      .amount {
        font-variant-numeric: tabular-nums;
        text-align: right;
      }
      .id {
        color: var(--rxa-text-muted);
      }
      .name {
        overflow-wrap: break-word;
      }
      .status {
        justify-self: start;
        font-size: 0.75rem;
        padding: 0.05rem 0.4rem;
        border-radius: var(--rxa-radius-pill);
        color: var(--rxa-text-muted);
        background: var(--rxa-surface-3);
      }
      .status[data-status='paid'] {
        color: var(--rxa-success);
        background: var(--rxa-success-bg);
      }
      .status[data-status='late'] {
        color: var(--rxa-danger);
        background: var(--rxa-danger-bg);
      }
      @container (max-width: 420px) {
        :host {
          grid-template-columns: 2rem minmax(0, 1fr) 3rem 4.75rem;
          gap: 0.4rem;
        }
        .avatar {
          display: none;
        }
      }
    `,
  ],
})
export class InvoiceRowComponent {
  readonly row = input.required<Row>();
  protected amount(): string {
    return money.format(this.row().amount);
  }
  protected dueDate(): string {
    return date.format(this.row().due);
  }
  protected initials(): string {
    return this.row()
      .name.split(' ')
      .filter((word) => /^\p{L}/u.test(word))
      .map((word) => word[0])
      .join('')
      .slice(0, 2);
  }
}

interface Run {
  route: ListRoute | 'empty';
  rows: number;
  start: number;
  last: number;
  longestFrame: number;
  shownAt?: number;
  doneAt?: number;
}

/**
 * Measures a navigation from the click: when the route shows, when its last
 * row is rendered and the longest frame in between. One requestAnimationFrame
 * loop does the timing, so the measuring itself never blocks.
 */
@Injectable()
export class RouteRenderMeter {
  readonly results = signal<Partial<Record<ListRoute, RouteResult>>>({});
  readonly running = signal(false);
  /** Set when an rxFor route was left before it finished rendering. */
  readonly leftEarly = signal<{ rendered: number; rows: number } | null>(null);

  private run: Run | null = null;
  private rafId = 0;

  /**
   * @param renderedRows rows of the current route in the DOM at click time
   */
  start(route: ListRoute | 'empty', rows: number, renderedRows: number): void {
    const previous = this.run;
    if (previous && previous.route === 'rx-for' && !previous.doneAt) {
      this.leftEarly.set({ rendered: renderedRows, rows: previous.rows });
    } else {
      this.leftEarly.set(null);
    }
    cancelAnimationFrame(this.rafId);
    const now = performance.now();
    this.run = { route, rows, start: now, last: now, longestFrame: 0 };
    this.running.set(route !== 'empty');
    this.rafId = requestAnimationFrame(() => this.frame());
  }

  /** The route's view is rendered: the next frame shows it. */
  rendered(): void {
    const run = this.run;
    if (run && run.shownAt === undefined) {
      requestAnimationFrame(() => (run.shownAt ??= performance.now()));
    }
  }

  /** Every row of the route is in the DOM. */
  done(): void {
    if (this.run && this.run.doneAt === undefined) {
      this.run.doneAt = performance.now();
    }
  }

  stop(): void {
    cancelAnimationFrame(this.rafId);
    this.run = null;
  }

  private frame(): void {
    const run = this.run;
    if (!run) {
      return;
    }
    const now = performance.now();
    run.longestFrame = Math.max(run.longestFrame, now - run.last);
    run.last = now;
    if (run.route === 'empty') {
      this.run = null;
      return;
    }
    if (run.shownAt !== undefined && run.doneAt !== undefined) {
      const route = run.route;
      this.results.update((results) => ({
        ...results,
        [route]: {
          rows: run.rows,
          shown: run.shownAt! - run.start,
          done: Math.max(run.doneAt!, run.shownAt!) - run.start,
          longestFrame: run.longestFrame,
        },
      }));
      this.running.set(false);
      // Finished: leaving this route now does not count as "left early".
      this.run = null;
      return;
    }
    this.rafId = requestAnimationFrame(() => this.frame());
  }
}
