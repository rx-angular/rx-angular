import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { rxEffects } from '@rx-angular/state/effects';
import { RxPush } from '@rx-angular/template/push';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const PUSH_BASIC_CODE = `@Component({
  selector: 'app-price',
  imports: [RxPush],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`
    <output #price>{{ price$ | push: { renderCallback: rendered } }}</output>
  \`,
})
export class PriceComponent {
  readonly price$ = new BehaviorSubject('128.40');
  readonly rendered = new Subject<string>();
  private readonly price = viewChild.required<ElementRef>('price');

  constructor() {
    // Emits the value once the push pipe has rendered it: the DOM is up to date.
    this.rendered
      .pipe(takeUntilDestroyed())
      .subscribe((value) => console.log(value, this.readDom()));
  }

  update(value: string) {
    this.price$.next(value);
    // Too early: the render is only scheduled, the DOM still shows the old price.
    console.log(this.readDom());
  }

  private readDom() {
    return this.price().nativeElement.textContent;
  }
}`;

interface LogRow {
  id: number;
  /** The value, or the last of a burst, that was emitted. */
  emitted: string;
  /** How many values the click emitted. */
  count: number;
  /** The DOM text read synchronously after `next()`. */
  domAfterNext: string;
  /** The DOM text read in the render callback, once it fired. */
  domInCallback: string | null;
  /** Milliseconds from the emission to the render callback. */
  after: number | null;
}

/**
 * Renders a price with the push pipe. OnPush with stable inputs, so the only
 * thing that re-renders it is the render the push pipe schedules.
 */
@Component({
  selector: 'rxa-push-price',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RxPush],
  template: `{{ price$() | push: { renderCallback: rendered() } }}`,
})
export class PushPriceComponent {
  readonly price$ = input.required<Observable<string>>();
  readonly rendered = input.required<Subject<string>>();
}

@Component({
  selector: 'rxa-push-basic-example',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PushPriceComponent, DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/template/legacy/push-pipe"
      source="apps/demos/src/app/features/template/push"
    />

    <h2>Push pipe: renderCallback</h2>
    <p class="text-muted">
      Pass a <code>Subject</code> as <code>renderCallback</code> and the push
      pipe emits each value into it once that value is rendered. Emit a price:
      the log reads the DOM right after <code>next()</code> and again in the
      callback. Only the callback sees the new price.
    </p>

    <div class="card p-3 mb-3">
      <div class="top">
        <div class="ticker">
          <code class="ticker__label"
            >price$ | push: {{ '{' }} renderCallback {{ '}' }}</code
          >
          <rxa-push-price
            class="ticker__value"
            [price$]="price$"
            [rendered]="rendered"
          />
        </div>
        <div class="actions">
          <button class="btn btn-primary" (click)="emit(1)">
            Emit a new price
          </button>
          <button class="btn btn-outline-primary" (click)="emit(5)">
            Emit 5 prices at once
          </button>
          @if (rows().length) {
            <button class="btn btn-sm btn-outline-secondary" (click)="clear()">
              Clear log
            </button>
          }
        </div>
      </div>

      @if (rows().length) {
        <table class="log" aria-label="Render log, newest first">
          <thead>
            <tr>
              <th scope="col">Emitted</th>
              <th scope="col" class="num">DOM right after next()</th>
              <th scope="col" class="num">DOM in renderCallback</th>
              <th scope="col" class="num">Callback after</th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.id) {
              <tr>
                <td>
                  <span class="mono">{{ row.emitted }}</span>
                  @if (row.count > 1) {
                    <span class="text-muted small">
                      last of {{ row.count }}</span
                    >
                  }
                </td>
                <td class="num">
                  <span class="mono">{{ row.domAfterNext }}</span>
                  <span class="verdict" data-verdict="old">old</span>
                </td>
                @if (row.domInCallback !== null) {
                  <td class="num">
                    <span class="mono">{{ row.domInCallback }}</span>
                    <span
                      class="verdict"
                      [attr.data-verdict]="
                        row.domInCallback === row.emitted ? 'new' : 'old'
                      "
                      >{{
                        row.domInCallback === row.emitted ? 'new' : 'old'
                      }}</span
                    >
                  </td>
                  <td class="num mono">{{ row.after }} ms</td>
                } @else {
                  <td class="num text-muted">waiting</td>
                  <td class="num text-muted">–</td>
                }
              </tr>
            }
          </tbody>
        </table>
        <p class="note text-muted mb-0">
          renderCallback fired <strong>{{ callbacks() }}</strong>
          {{ callbacks() === 1 ? 'time' : 'times' }} for
          <strong>{{ emitted() }}</strong> emitted
          {{ emitted() === 1 ? 'value' : 'values' }}. A burst renders once, with
          its last value.
        </p>
      } @else {
        <p class="note text-muted mb-0">
          The log appears here. The push pipe renders on the
          <code>normal</code> strategy, so the render runs in a later task than
          <code>next()</code>.
        </p>
      }
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="price.component.ts" [code]="exampleCode" />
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
      .top {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        justify-content: space-between;
        gap: 0.75rem;
      }
      .ticker {
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
        min-width: 0;
      }
      .ticker__label {
        align-self: flex-start;
        font-size: 0.8rem;
      }
      .ticker__value {
        display: block;
        font-family: var(--rxa-mono);
        font-size: 2.25rem;
        font-weight: 700;
        line-height: 1.15;
        font-variant-numeric: tabular-nums;
        color: var(--rxa-text);
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
      }
      .log {
        width: 100%;
        margin-top: 0.75rem;
        border-collapse: collapse;
        font-size: 0.85rem;
        font-variant-numeric: tabular-nums;
      }
      .log th,
      .log td {
        padding: 0.35rem 0.4rem;
        border-bottom: 1px solid var(--rxa-border);
        text-align: left;
        vertical-align: baseline;
      }
      .log thead th {
        font-size: 0.75rem;
        font-weight: 600;
        color: var(--rxa-text-muted);
        line-height: 1.25;
        vertical-align: bottom;
      }
      .log .num {
        text-align: right;
      }
      .mono {
        font-family: var(--rxa-mono);
      }
      .verdict {
        display: inline-block;
        margin-left: 0.3rem;
        padding: 0 0.4rem;
        border-radius: var(--rxa-radius-pill);
        font-size: 0.72rem;
        font-weight: 600;
      }
      .verdict[data-verdict='old'] {
        color: var(--rxa-warn);
        background: var(--rxa-warn-bg);
      }
      .verdict[data-verdict='new'] {
        color: var(--rxa-success);
        background: var(--rxa-success-bg);
      }
      .note {
        margin-top: 0.6rem;
        font-size: 0.85rem;
      }
      .note strong {
        color: var(--rxa-text);
      }
    `,
  ],
})
export class PushBasicComponent {
  protected readonly exampleCode = PUSH_BASIC_CODE;

  private readonly source = new BehaviorSubject<string>('128.40');
  protected readonly price$ = this.source.asObservable();
  protected readonly rendered = new Subject<string>();

  protected readonly rows = signal<LogRow[]>([]);
  protected readonly callbacks = signal(0);
  protected readonly emitted = signal(0);

  private readonly priceEl = viewChild.required(PushPriceComponent, {
    read: ElementRef<HTMLElement>,
  });
  private nextId = 0;
  private emittedAt = 0;

  constructor() {
    rxEffects(({ register }) =>
      register(this.rendered, (value) => {
        const dom = this.readDom();
        const after =
          Math.round((performance.now() - this.emittedAt) * 10) / 10;
        this.callbacks.update((n) => n + 1);
        this.rows.update((rows) =>
          rows.map((row) =>
            row.domInCallback === null && row.emitted === value
              ? { ...row, domInCallback: dom, after }
              : row,
          ),
        );
      }),
    );
  }

  protected emit(count: number): void {
    let value = this.source.value;
    this.emittedAt = performance.now();
    for (let i = 0; i < count; i++) {
      value = nextPrice(value);
      this.source.next(value);
    }
    const domAfterNext = this.readDom();
    this.emitted.update((n) => n + count);
    this.rows.update((rows) =>
      [
        {
          id: ++this.nextId,
          emitted: value,
          count,
          domAfterNext,
          domInCallback: null,
          after: null,
        },
        ...rows,
      ].slice(0, 6),
    );
  }

  protected clear(): void {
    this.rows.set([]);
    this.callbacks.set(0);
    this.emitted.set(0);
  }

  private readDom(): string {
    return (this.priceEl().nativeElement.textContent ?? '').trim();
  }
}

/** A random walk around the current price, two decimals. */
function nextPrice(current: string): string {
  const delta = (Math.random() * 4 - 2) | 0 || 1;
  const cents = Math.round(Number(current) * 100) + delta * 37;
  return (Math.max(cents, 1000) / 100).toFixed(2);
}
