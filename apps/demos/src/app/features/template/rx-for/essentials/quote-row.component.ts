import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injectable,
  input,
  OnChanges,
  OnInit,
  signal,
  SimpleChanges,
  viewChild,
} from '@angular/core';

export interface Quote {
  id: string;
  symbol: string;
  price: number;
  /** Difference to the previous price, used for the ▲ / ▼ marker. */
  change: number;
}

/**
 * Hands out an increasing number to every row view that gets created, so the
 * demo can show whether `rxFor` kept a row's view or re-created it.
 */
@Injectable()
export class ViewCounter {
  readonly created = signal(0);

  next(): number {
    this.created.update((n) => n + 1);
    return this.created();
  }

  reset(): void {
    this.created.set(0);
  }
}

const reducedMotion = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Plays a short highlight with the Web Animations API. Unlike a CSS class, it
 * does not replay when rxFor moves the element to another position.
 */
function flash(element: HTMLElement, from: Keyframe, duration: number): void {
  element.getAnimations().forEach((animation) => animation.cancel());
  element.animate([from, {}], {
    duration: reducedMotion() ? 1 : duration,
    easing: 'ease-out',
  });
}

/**
 * One row of the watchlist. It is OnPush, so its template only runs when
 * `rxFor` hands it a new item or new context values.
 */
@Component({
  selector: 'rxa-quote-row',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.even]': 'even()',
  },
  template: `
    <span class="pos" title="index / count">{{ index() }}/{{ count() }}</span>
    <span class="sym">{{ quote().symbol }}</span>
    <span class="ctx">
      @if (first()) {
        <span class="tag tag--edge">first</span>
      }
      @if (last()) {
        <span class="tag tag--edge">last</span>
      }
      <span class="tag">{{ even() ? 'even' : 'odd' }}</span>
    </span>
    <span #price class="price">
      {{ priceText() }}
      <span class="dir" [attr.data-dir]="direction()">{{ arrow() }}</span>
    </span>
    <span class="view" title="The embedded view this row lives in"
      >view #{{ viewId }}</span
    >
  `,
  styles: [
    `
      :host {
        display: grid;
        grid-template-columns: 4.75rem minmax(0, 1fr) auto 5.5rem 4.25rem;
        grid-template-areas: 'pos sym ctx price view';
        align-items: center;
        gap: 0.5rem;
        min-height: 2rem;
        padding: 0.2rem 0.6rem;
        border-radius: var(--rxa-radius-sm);
        font-size: 0.875rem;
      }
      :host(.even) {
        background: var(--rxa-surface-3);
      }
      .pos {
        grid-area: pos;
        font-family: var(--rxa-mono);
        font-size: 0.8rem;
        color: var(--rxa-text-muted);
      }
      .sym {
        grid-area: sym;
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .ctx {
        grid-area: ctx;
        display: flex;
        gap: 0.25rem;
        justify-content: flex-end;
      }
      .tag {
        font-size: 0.7rem;
        line-height: 1;
        padding: 0.2rem 0.4rem;
        border-radius: var(--rxa-radius-pill);
        border: 1px solid var(--rxa-border-strong);
        color: var(--rxa-text-muted);
      }
      .tag--edge {
        border-color: var(--rxa-info);
        color: var(--rxa-info);
        background: var(--rxa-info-bg);
      }
      .price {
        grid-area: price;
        justify-self: end;
        font-family: var(--rxa-mono);
        font-variant-numeric: tabular-nums;
        padding: 0.1rem 0.3rem;
        border-radius: var(--rxa-radius-sm);
        white-space: nowrap;
      }
      .dir {
        display: inline-block;
        width: 0.8rem;
        font-size: 0.7rem;
      }
      .dir[data-dir='up'] {
        color: var(--rxa-success);
      }
      .dir[data-dir='down'] {
        color: var(--rxa-danger);
      }
      .view {
        grid-area: view;
        justify-self: end;
        font-family: var(--rxa-mono);
        font-size: 0.75rem;
        color: var(--rxa-accent);
        white-space: nowrap;
      }
      /* Narrow screens: the context tags move to a second line. */
      @container (max-width: 420px) {
        :host {
          grid-template-columns: 2.5rem minmax(0, 1fr) auto;
          grid-template-areas:
            'pos sym price'
            'pos ctx view';
          row-gap: 0.15rem;
          padding: 0.3rem 0.5rem;
        }
        .ctx {
          justify-content: flex-start;
        }
      }
    `,
  ],
})
export class QuoteRowComponent implements OnChanges, OnInit {
  readonly quote = input.required<Quote>();
  readonly index = input.required<number>();
  readonly count = input.required<number>();
  readonly first = input.required<boolean>();
  readonly last = input.required<boolean>();
  readonly even = input.required<boolean>();

  /** Assigned once, when rxFor creates the view for this row. */
  protected readonly viewId = inject(ViewCounter).next();

  protected readonly priceText = computed(() => this.quote().price.toFixed(2));
  protected readonly direction = computed(() => {
    const change = this.quote().change;
    return change > 0 ? 'up' : change < 0 ? 'down' : 'flat';
  });
  protected readonly arrow = computed(() =>
    this.direction() === 'up' ? '▲' : this.direction() === 'down' ? '▼' : '',
  );

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly priceEl =
    viewChild.required<ElementRef<HTMLElement>>('price');

  ngOnInit(): void {
    // A freshly created view gets an outline, so re-created rows stand out.
    flash(
      this.host.nativeElement,
      { boxShadow: 'inset 0 0 0 2px var(--rxa-accent)' },
      1200,
    );
  }

  ngOnChanges(changes: SimpleChanges): void {
    const change = changes['quote'];
    if (!change || change.firstChange) {
      return;
    }
    const previous = change.previousValue as Quote;
    const current = change.currentValue as Quote;
    if (previous.price !== current.price) {
      // The same view received a new price: flash only this binding.
      const color = current.price > previous.price ? 'success' : 'danger';
      flash(
        this.priceEl().nativeElement,
        {
          background: `var(--rxa-${color}-bg)`,
          boxShadow: `0 0 0 1px var(--rxa-${color})`,
        },
        900,
      );
    }
  }
}
