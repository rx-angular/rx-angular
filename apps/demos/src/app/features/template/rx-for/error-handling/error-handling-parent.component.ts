import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ErrorHandler,
  forwardRef,
  signal,
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { rxEffects } from '@rx-angular/state/effects';
import { RxFor } from '@rx-angular/template/for';
import {
  EMPTY,
  interval,
  map,
  merge,
  Observable,
  retry,
  Subject,
  switchMap,
  tap,
  timer,
} from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import { RemountDirective } from '../../../../shared/remount/remount.directive';

interface Order {
  id: number;
  customer: string;
  total: number;
}

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const ERROR_HANDLING_CODE = `@Component({
  imports: [RxFor],
  template: \`
    @if (error()) {
      <p role="status">{{ error() }}. Reconnecting…</p>
    }
    <app-order *rxFor="let order of orders$; trackBy: 'id'" [order]="order" />
  \`,
})
export class OrdersComponent {
  readonly error = signal<string | null>(null);

  // Without retry, an error ends the stream: rxFor reports it to the
  // ErrorHandler, keeps the last rendered rows and stops updating.
  readonly orders$ = inject(OrderService)
    .liveOrders()
    .pipe(
      retry({
        delay: (error) => {
          this.error.set(error.message);
          return timer(2000).pipe(tap(() => this.error.set(null)));
        },
      }),
    );
}`;

const CUSTOMERS = [
  'Maya Robinson',
  'Jonas Weber',
  'Aiko Tanaka',
  'Lucas Moreau',
  'Sofia Rossi',
  'Noah Okafor',
  'Elena Petrova',
  'Omar Haddad',
];
const VISIBLE_ORDERS = 5;
const RETRY_DELAY = 2000;

function createOrder(id: number): Order {
  return {
    id,
    customer: CUSTOMERS[id % CUSTOMERS.length],
    total: Math.round((12 + Math.random() * 180) * 100) / 100,
  };
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Provides its own ErrorHandler to everything inside its element, so the demo
 * can show what rxFor reports. RxFor injects `ErrorHandler` like any service.
 */
@Directive({
  selector: '[rxaErrorCapture]',
  exportAs: 'rxaErrorCapture',
  standalone: true,
  providers: [
    {
      provide: ErrorHandler,
      useExisting: forwardRef(() => ErrorCaptureDirective),
    },
  ],
})
export class ErrorCaptureDirective implements ErrorHandler {
  readonly error = signal<string | null>(null);

  handleError(error: unknown): void {
    this.error.set(describe(error));
  }
}

@Component({
  selector: 'rxa-error-handling-parent',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RemountDirective,
    RxFor,
    ErrorCaptureDirective,
    DocsLinkComponent,
    CodeHighlightComponent,
  ],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-for"
      source="apps/demos/src/app/features/template/rx-for/error-handling"
    />

    <h2>rxFor: when the source errors</h2>
    <p class="text-muted">
      Both lists render the same live order feed with <code>*rxFor</code>. Press
      <em>Make the source fail</em>. rxFor has no error template: it passes the
      error to Angular's <code>ErrorHandler</code>, keeps the rows it rendered
      last and stops updating. Handle the error in the stream, for example with
      <code>retry</code>, and the list keeps working.
    </p>

    <div class="card p-3 mb-3">
      <div class="actions">
        <button class="btn btn-outline-danger btn-sm" (click)="fail()">
          Make the source fail
        </button>
        <button class="btn btn-outline-primary btn-sm" (click)="addOrder()">
          Add an order
        </button>
        <label class="toggle">
          <input
            type="checkbox"
            [checked]="live()"
            (change)="live.set($any($event.target).checked)"
          />
          New order every 2 s
        </label>
        <button class="btn btn-outline-secondary btn-sm" (click)="restart()">
          Restart both lists
        </button>
      </div>

      <div class="panels">
        <ng-container *rxaRemount="run()">
          <section class="panel" rxaErrorCapture #plain="rxaErrorCapture">
            <h3 class="panel__title">No error handling</h3>
            <p class="panel__code">
              <code>*rxFor="let order of orders$"</code>
            </p>
            <div class="status" aria-live="polite">
              @if (plain.error(); as error) {
                <p class="status__msg status__msg--danger">
                  <strong>Stopped.</strong> ErrorHandler received "{{ error }}".
                  New orders no longer arrive.
                </p>
              } @else {
                <p class="status__msg">Listening for new orders.</p>
              }
            </div>
            <ol class="orders" aria-label="Orders, no error handling">
              <li class="order" *rxFor="let order of orders$; trackBy: 'id'">
                <span class="order__id">#{{ order.id }}</span>
                <span class="order__customer">{{ order.customer }}</span>
                <span class="order__total">{{ format(order.total) }}</span>
              </li>
            </ol>
          </section>

          <section class="panel" rxaErrorCapture #handled="rxaErrorCapture">
            <h3 class="panel__title">Handled with <code>retry</code></h3>
            <p class="panel__code">
              <code>*rxFor="let order of ordersWithRetry$"</code>
            </p>
            <div class="status" aria-live="polite">
              @if (retryError(); as error) {
                <p class="status__msg status__msg--warn">
                  <strong>The source failed:</strong> {{ error }}. Reconnecting
                  in {{ retryDelay / 1000 }} s…
                </p>
              } @else if (handled.error(); as error) {
                <p class="status__msg status__msg--danger">
                  ErrorHandler received "{{ error }}".
                </p>
              } @else {
                <p class="status__msg">Listening for new orders.</p>
              }
            </div>
            <ol class="orders" aria-label="Orders, handled with retry">
              <li
                class="order"
                *rxFor="let order of ordersWithRetry$; trackBy: 'id'"
              >
                <span class="order__id">#{{ order.id }}</span>
                <span class="order__customer">{{ order.customer }}</span>
                <span class="order__total">{{ format(order.total) }}</span>
              </li>
            </ol>
          </section>
        </ng-container>
      </div>
      <p class="hint text-muted">
        In the unhandled case the browser console also logs the error once as
        uncaught. Press <em>Restart both lists</em> to create the lists again.
      </p>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="orders.component.ts" [code]="exampleCode" />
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
        align-items: center;
        gap: 0.5rem 0.75rem;
      }
      .toggle {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        min-height: 1.75rem;
        margin: 0;
        font-size: 0.875rem;
        cursor: pointer;
      }
      .toggle input {
        accent-color: var(--rxa-brand);
        width: 1rem;
        height: 1rem;
      }
      .hint {
        margin: 0.6rem 0 0;
        font-size: 0.8125rem;
      }
      .panels {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
        gap: 0.75rem;
        margin-top: 0.75rem;
      }
      .panel {
        min-width: 0;
        padding: 0.75rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-2);
      }
      .panel__title {
        margin: 0;
        font-size: 1rem;
        font-weight: 600;
      }
      .panel__code {
        margin: 0.2rem 0 0.5rem;
        font-size: 0.8rem;
        overflow-wrap: anywhere;
      }
      .status {
        min-height: 3.6rem;
      }
      .status__msg {
        margin: 0;
        padding: 0.4rem 0.6rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        font-size: 0.85rem;
        color: var(--rxa-text-muted);
      }
      .status__msg--danger {
        color: var(--rxa-text);
        background: var(--rxa-danger-bg);
        border-color: color-mix(in srgb, var(--rxa-danger) 40%, transparent);
      }
      .status__msg--warn {
        color: var(--rxa-text);
        background: var(--rxa-warn-bg);
        border-color: color-mix(in srgb, var(--rxa-warn) 40%, transparent);
      }
      .orders {
        list-style: none;
        display: grid;
        align-content: start;
        gap: 0.3rem;
        margin: 0.5rem 0 0;
        padding: 0;
        min-height: 12.5rem;
      }
      .order {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: center;
        gap: 0.6rem;
        padding: 0.35rem 0.6rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface);
        font-size: 0.875rem;
      }
      .order__id {
        font-family: var(--rxa-mono);
        font-size: 0.8rem;
        color: var(--rxa-text-muted);
        font-variant-numeric: tabular-nums;
      }
      .order__customer {
        overflow-wrap: break-word;
      }
      .order__total {
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
    `,
  ],
})
export class ErrorHandlingParentComponent {
  protected readonly exampleCode = ERROR_HANDLING_CODE;
  protected readonly retryDelay = RETRY_DELAY;

  /** The "server": the latest orders, newest first. */
  private nextId = 1001;
  private readonly orders = signal<Order[]>(
    Array.from({ length: 3 }, () => createOrder(this.nextId++)).reverse(),
  );
  private readonly failure$ = new Subject<void>();

  /** A live feed of the orders that errors when "Make the source fail" is pressed. */
  protected readonly orders$: Observable<Order[]> = merge(
    toObservable(this.orders),
    this.failure$.pipe(
      map((): never => {
        throw new Error('503 Service Unavailable');
      }),
    ),
  );

  protected readonly retryError = signal<string | null>(null);
  protected readonly ordersWithRetry$ = this.orders$.pipe(
    retry({
      delay: (error) => {
        this.retryError.set(describe(error));
        return timer(RETRY_DELAY).pipe(tap(() => this.retryError.set(null)));
      },
    }),
  );

  protected readonly live = signal(true);
  /** Changing it re-creates both lists. */
  protected readonly run = signal(0);

  private readonly money = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'EUR',
  });

  constructor() {
    rxEffects(({ register }) =>
      register(
        toObservable(this.live).pipe(
          switchMap((live) => (live ? interval(2000) : EMPTY)),
        ),
        () => this.addOrder(),
      ),
    );
  }

  protected addOrder(): void {
    const order = createOrder(this.nextId++);
    this.orders.update((list) => [order, ...list].slice(0, VISIBLE_ORDERS));
  }

  protected fail(): void {
    this.failure$.next();
  }

  protected restart(): void {
    this.retryError.set(null);
    this.run.update((run) => run + 1);
  }

  protected format(total: number): string {
    return this.money.format(total);
  }
}
