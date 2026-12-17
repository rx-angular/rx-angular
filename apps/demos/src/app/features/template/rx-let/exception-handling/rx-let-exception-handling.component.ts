import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { RxLet } from '@rx-angular/template/let';
import { BehaviorSubject, Subject } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import { RX_LET_DEMO_STYLES } from '../shared/rx-let-demo-kit';

interface Product {
  name: string;
  price?: number;
}

const PRODUCTS: Product[] = [
  { name: 'Keyboard', price: 49 },
  { name: 'Mouse', price: 19 },
  { name: 'Monitor' },
  { name: 'Headset', price: 89 },
  { name: 'Webcam' },
];

/** The exception the price component throws, so the demo can spot it. */
class MissingPriceError extends Error {}

function requirePrice(product: Product): Required<Product> {
  if (product.price === undefined) {
    throw new MissingPriceError(`Price missing for ${product.name}`);
  }
  return product as Required<Product>;
}

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const EXCEPTION_CODE = `function requirePrice(product: Product): Required<Product> {
  if (product.price === undefined) {
    // an exception while rendering, not an error of the source
    throw new Error(\`Price missing for \${product.name}\`);
  }
  return product as Required<Product>;
}

@Component({
  selector: 'app-price',
  template: \`{{ product().name }}: {{ product().price }} EUR\`,
})
export class PriceComponent {
  product = input.required({ transform: requirePrice });
}

@Component({
  imports: [RxLet, PriceComponent],
  template: \`
    <app-price
      *rxLet="product$; let product; renderCallback: rendered$"
      [product]="product"
    />
  \`,
})
export class ShopComponent {
  product$ = new BehaviorSubject<Product>({ name: 'Keyboard', price: 49 });
  // emits after each successful render only
  rendered$ = new Subject<Product>();
}`;

@Component({
  selector: 'rxa-exception-price',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="name">{{ product().name }}</span>
    <span class="price">{{ product().price }} EUR</span>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 0.25rem 0.75rem;
      }
      .name {
        font-size: 1.6rem;
        font-weight: 700;
        line-height: 1.2;
      }
      .price {
        font-size: 1.1rem;
        font-variant-numeric: tabular-nums;
      }
    `,
  ],
})
class PriceComponent {
  /** Throws for a product without a price: the view keeps its last render. */
  readonly product = input.required({ transform: requirePrice });
}

@Component({
  selector: 'rxa-rx-let-exception-handling',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RxLet, PriceComponent, DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-let"
      source="apps/demos/src/app/features/template/rx-let/exception-handling"
    />

    <h2>rxLet: exceptions while rendering</h2>
    <p class="text-muted">
      An exception thrown while a value renders is not an error of the source.
      Here a child component throws for a product without a price.
      <code>*rxLet</code> keeps the last good render on screen, the source stays
      open and the next value renders as usual. The <code>error</code> template
      and the <code>error</code> variable are only for errors the source emits.
    </p>

    <div class="card p-3 mb-3">
      <div class="actions">
        <button class="btn btn-primary" (click)="next()">Next product</button>
      </div>

      <div class="rxa-stat-row mt-3">
        <span class="rxa-stat">
          <span class="rxa-stat-label">Emitted</span>
          <span class="rxa-stat-value">{{ emitted().name }}</span>
        </span>
        <span class="rxa-stat">
          <span class="rxa-stat-label">On screen</span>
          <span class="rxa-stat-value">{{ rendered()?.name }}</span>
        </span>
      </div>

      <div class="rxa-demo-columns panels mt-3">
        <section aria-labelledby="exc-view">
          <h3 class="panel-title" id="exc-view">
            The <code>*rxLet</code> view
          </h3>
          <div
            class="view"
            data-kind="next"
            *rxLet="
              product$;
              let product;
              let e = error;
              renderCallback: rendered$
            "
          >
            <span class="tag">
              <span>next template</span>
              <span class="ctx">error: {{ e ? 'Error' : 'false' }}</span>
            </span>
            <rxa-exception-price [product]="product" />
          </div>
          <p class="hint" aria-live="polite">
            @if (emitted() === rendered()) {
              {{ emitted().name }} rendered.
            } @else {
              Rendering {{ emitted().name }} threw: the view still shows
              {{ rendered()?.name }}.
            }
          </p>
        </section>

        <section aria-labelledby="exc-log">
          <h3 class="panel-title" id="exc-log">Exceptions thrown</h3>
          <div class="view" [attr.data-kind]="log().length ? 'error' : 'none'">
            <span class="tag">
              <span>{{
                log().length ? log().length + ' so far' : 'none yet'
              }}</span>
            </span>
            @if (log().length) {
              <ol class="entries">
                @for (entry of log().slice(0, 4); track entry.id) {
                  <li>
                    <span class="num text-muted">#{{ entry.id }}</span>
                    {{ entry.message }}
                  </li>
                }
              </ol>
            } @else {
              <p class="text-muted small mb-0">
                Click "Next product" until a product without a price comes up.
              </p>
            }
          </div>
          <p class="hint">
            The exception is not caught for you: it shows up in the console as
            an uncaught error, so fix the template or the data.
          </p>
        </section>
      </div>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="shop.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    RX_LET_DEMO_STYLES,
    `
      .emitted {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
      }
      .view {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
      }
      .entries {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 0.3rem;
        font-size: 0.9rem;
      }
      .entries li {
        overflow-wrap: break-word;
      }
    `,
  ],
})
export class ExceptionHandlingComponent {
  protected readonly exampleCode = EXCEPTION_CODE;
  protected readonly log = signal<{ id: number; message: string }[]>([]);

  private index = 0;
  protected readonly emitted = signal<Product>(PRODUCTS[0]);
  protected readonly rendered = signal<Product | undefined>(undefined);
  protected readonly product$ = new BehaviorSubject<Product>(PRODUCTS[0]);
  /** rxLet calls next() on it after every successful render. */
  protected readonly rendered$ = new Subject<Product>();

  constructor() {
    this.rendered$.subscribe((product) => this.rendered.set(product));

    // Demo plumbing: list the exceptions the price component throws. They
    // reach the page as uncaught errors.
    let id = 0;
    const onError = (event: ErrorEvent) => {
      if (event.error instanceof MissingPriceError) {
        const entry = { id: ++id, message: event.error.message };
        this.log.update((log) => [entry, ...log]);
      }
    };
    window.addEventListener('error', onError);
    inject(DestroyRef).onDestroy(() =>
      window.removeEventListener('error', onError),
    );
  }

  next(): void {
    this.index = (this.index + 1) % PRODUCTS.length;
    const product = PRODUCTS[this.index];
    this.emitted.set(product);
    this.product$.next(product);
  }
}
