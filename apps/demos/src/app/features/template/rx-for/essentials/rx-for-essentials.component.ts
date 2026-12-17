import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { rxEffects } from '@rx-angular/state/effects';
import { RxFor } from '@rx-angular/template/for';
import { EMPTY, interval, Subject, switchMap } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import { Quote, QuoteRowComponent, ViewCounter } from './quote-row.component';

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const RX_FOR_CODE = `@Component({
  imports: [RxFor, QuoteRowComponent],
  template: \`
    <rxa-quote-row
      *rxFor="
        let quote of quotes;
        trackBy: 'id';
        renderCallback: rendered;
        let index = index;
        let count = count;
        let first = first;
        let last = last;
        let even = even
      "
      [quote]="quote"
      [index]="index"
      [count]="count"
      [first]="first"
      [last]="last"
      [even]="even"
    />
  \`,
})
export class WatchlistComponent {
  readonly quotes = signal<Quote[]>(createQuotes(8)); // or an Observable
  readonly rendered = new Subject<Quote[]>();

  updateOne(id: string) {
    // Same id, new object: rxFor keeps the row's view.
    this.quotes.update((l) => l.map((q) => (q.id === id ? movePrice(q) : q)));
  }
}`;

const SYMBOLS = [
  'ACME',
  'GLOBEX',
  'INITECH',
  'HOOLI',
  'UMBRELLA',
  'WAYNE',
  'STARK',
  'WONKA',
  'TYRELL',
  'OSCORP',
  'SOYLENT',
  'VANDELAY',
];
const MAX_ROWS = SYMBOLS.length;

function randomInt(max: number): number {
  return Math.floor(Math.random() * max);
}

function createQuote(symbol: string): Quote {
  return {
    id: symbol,
    symbol,
    price: Math.round((20 + Math.random() * 280) * 100) / 100,
    change: 0,
  };
}

/** Returns a new object with the same id and a slightly different price. */
function movePrice(quote: Quote): Quote {
  const delta =
    Math.round((Math.random() - 0.5) * quote.price * 4) / 100 || 0.01;
  const price = Math.max(1, Math.round((quote.price + delta) * 100) / 100);
  return { ...quote, price, change: price - quote.price };
}

@Component({
  selector: 'rxa-rx-for-essentials',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RxFor,
    QuoteRowComponent,
    DocsLinkComponent,
    CodeHighlightComponent,
  ],
  providers: [ViewCounter],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-for"
      source="apps/demos/src/app/features/template/rx-for/essentials"
    />

    <h2>rxFor: trackBy, context variables and live updates</h2>
    <p class="intro text-muted">
      A watchlist rendered with <code>*rxFor</code> and
      <code>trackBy: 'id'</code>. Change the list: rows keep their view (the
      <span class="legend-view">view #</span> stays) and only the changed
      binding flashes. Each row also shows the context variables
      <code>index</code>/<code>count</code>, <code>first</code>,
      <code>last</code> and <code>even</code>/<code>odd</code>.
    </p>

    <div class="card p-3 mb-3">
      <div class="actions">
        <button
          class="btn btn-primary btn-sm"
          (click)="updateOne()"
          [disabled]="!quotes().length"
        >
          Update one price
        </button>
        <button
          class="btn btn-outline-primary btn-sm"
          (click)="add()"
          [disabled]="quotes().length >= maxRows"
        >
          Add
        </button>
        <button
          class="btn btn-outline-primary btn-sm"
          (click)="remove()"
          [disabled]="!quotes().length"
        >
          Remove
        </button>
        <button
          class="btn btn-outline-primary btn-sm"
          (click)="shuffle()"
          [disabled]="quotes().length < 2"
        >
          Shuffle
        </button>
        <button
          class="btn btn-outline-secondary btn-sm"
          (click)="replaceAll()"
          title="Same ids and prices, but every item is a new object"
        >
          Replace all objects
        </button>
      </div>

      <div class="options">
        <label class="toggle">
          <input
            type="checkbox"
            [checked]="trackById()"
            (change)="setTrackBy($any($event.target).checked)"
          />
          <code>trackBy: 'id'</code>
        </label>
        <label class="toggle">
          <input
            type="checkbox"
            [checked]="live()"
            (change)="live.set($any($event.target).checked)"
          />
          Live prices
        </label>
        <span class="stats">
          <span class="stat"
            >views created <strong>{{ viewsCreated() }}</strong></span
          >
          <span class="stat"
            ><code>renderCallback</code> <strong>{{ renders() }}×</strong></span
          >
        </span>
      </div>

      <div class="list">
        <div class="list__head" aria-hidden="true">
          <span>index/count</span>
          <span>symbol</span>
          <span class="end">context</span>
          <span class="end">price</span>
          <span class="end">view</span>
        </div>
        @if (trackById()) {
          <rxa-quote-row
            *rxFor="
              let quote of quotes;
              trackBy: 'id';
              renderCallback: rendered;
              let index = index;
              let count = count;
              let first = first;
              let last = last;
              let even = even
            "
            [quote]="quote"
            [index]="index"
            [count]="count"
            [first]="first"
            [last]="last"
            [even]="even"
          />
        } @else {
          <rxa-quote-row
            *rxFor="
              let quote of quotes;
              renderCallback: rendered;
              let index = index;
              let count = count;
              let first = first;
              let last = last;
              let even = even
            "
            [quote]="quote"
            [index]="index"
            [count]="count"
            [first]="first"
            [last]="last"
            [even]="even"
          />
        }
        @if (!quotes().length) {
          <p class="text-muted empty">The list is empty. Add a row.</p>
        }
      </div>

      <p class="hint text-muted">
        @if (trackById()) {
          Without <code>trackBy</code>, rxFor tracks items by reference: turn it
          off and press <em>Replace all objects</em> or
          <em>Update one price</em> to see rows re-created.
        } @else {
          Tracking by reference: every new object gets a new view, so
          <em>Replace all objects</em> re-creates all rows.
        }
      </p>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="watchlist.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .intro code {
        white-space: nowrap;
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
        column-gap: 1rem;
        font-size: 0.875rem;
      }
      .toggle {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        cursor: pointer;
        margin: 0;
      }
      .toggle input {
        accent-color: var(--rxa-brand);
        width: 1rem;
        height: 1rem;
      }
      .stats {
        display: inline-flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        margin-left: auto;
        color: var(--rxa-text-muted);
      }
      .stat strong {
        color: var(--rxa-text);
        font-variant-numeric: tabular-nums;
      }
      .list {
        container-type: inline-size;
        margin-top: 0.75rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        padding: 0.25rem;
      }
      .list__head {
        display: grid;
        grid-template-columns: 4.75rem minmax(0, 1fr) auto 5.5rem 4.25rem;
        gap: 0.5rem;
        padding: 0.2rem 0.6rem;
        font-size: 0.75rem;
        color: var(--rxa-text-muted);
      }
      .list__head .end {
        text-align: right;
      }
      @container (max-width: 420px) {
        .list__head {
          display: none;
        }
      }
      .empty {
        margin: 0.5rem;
      }
      .hint {
        margin: 0.6rem 0 0;
        font-size: 0.8rem;
      }
      .legend-view {
        font-family: var(--rxa-mono);
        color: var(--rxa-accent);
      }
    `,
  ],
})
export class RxForEssentialsComponent {
  protected readonly exampleCode = RX_FOR_CODE;
  protected readonly maxRows = MAX_ROWS;

  protected readonly quotes = signal<Quote[]>(
    SYMBOLS.slice(0, 8).map(createQuote),
  );
  protected readonly trackById = signal(true);
  protected readonly live = signal(false);
  protected readonly renders = signal(0);
  protected readonly rendered = new Subject<Quote[]>();

  private readonly viewCounter = inject(ViewCounter);
  protected readonly viewsCreated = this.viewCounter.created;

  constructor() {
    rxEffects(({ register }) => {
      register(this.rendered, () => this.renders.update((n) => n + 1));
      register(
        toObservable(this.live).pipe(
          switchMap((live) => (live ? interval(700) : EMPTY)),
        ),
        () => this.updateOne(),
      );
    });
  }

  protected updateOne(): void {
    const list = this.quotes();
    if (!list.length) {
      return;
    }
    const id = list[randomInt(list.length)].id;
    this.quotes.update((quotes) =>
      quotes.map((q) => (q.id === id ? movePrice(q) : q)),
    );
  }

  protected add(): void {
    const used = new Set(this.quotes().map((q) => q.symbol));
    const free = SYMBOLS.filter((s) => !used.has(s));
    if (!free.length) {
      return;
    }
    const quote = createQuote(free[randomInt(free.length)]);
    this.quotes.update((list) => {
      const at = randomInt(list.length + 1);
      return [...list.slice(0, at), quote, ...list.slice(at)];
    });
  }

  protected remove(): void {
    this.quotes.update((list) => {
      const at = randomInt(list.length);
      return list.filter((_, i) => i !== at);
    });
  }

  protected shuffle(): void {
    this.quotes.update((list) => {
      const next = [...list];
      for (let i = next.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [next[i], next[j]] = [next[j], next[i]];
      }
      // Make sure something actually moved.
      return next.every((q, i) => q === list[i]) && next.length > 1
        ? [...next.slice(1), next[0]]
        : next;
    });
  }

  protected replaceAll(): void {
    // Same ids, same prices, new object references.
    this.quotes.update((list) => list.map((q) => ({ ...q })));
  }

  protected setTrackBy(on: boolean): void {
    // Switching re-creates the whole list; restart the view numbers.
    this.viewCounter.reset();
    this.trackById.set(on);
  }
}
