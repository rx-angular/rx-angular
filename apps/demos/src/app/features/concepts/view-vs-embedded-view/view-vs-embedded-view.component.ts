import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';
import { CheckTracker } from '../shared/check-tracker';
import {
  DETAILS,
  PriceFeed,
  VevComponentViewComponent,
  VevEmbeddedViewComponent,
} from './view-vs-embedded-view.views';

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const VIEW_VS_EMBEDDED_VIEW_CODE = `// Component view: detectChanges() checks the whole template.
@Component({
  selector: 'app-product',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe],
  template: \`
    <p>Price {{ price | currency: 'EUR' }}</p>
    @for (row of details; track row.label) {
      <p>{{ row.label }}: {{ row.value }}</p>
    }
  \`,
})
export class ProductComponent {
  private readonly cdRef = inject(ChangeDetectorRef);
  readonly details = DETAILS;
  price = 39;

  constructor() {
    price$.pipe(takeUntilDestroyed()).subscribe((price) => {
      this.price = price;
      this.cdRef.detectChanges();
    });
  }
}

// Embedded view: *rxLet checks only its own template.
@Component({
  selector: 'app-product-rx-let',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, RxLet],
  template: \`
    <p *rxLet="price$; let price">Price {{ price | currency: 'EUR' }}</p>
    @for (row of details; track row.label) {
      <p>{{ row.label }}: {{ row.value }}</p>
    }
  \`,
})
export class ProductRxLetComponent {
  readonly details = DETAILS;
  readonly price$ = price$;
}`;

@Component({
  selector: 'rxa-cd-embedded-view-parent01',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CheckTracker, PriceFeed],
  imports: [
    DocsLinkComponent,
    CodeHighlightComponent,
    VevComponentViewComponent,
    VevEmbeddedViewComponent,
  ],
  template: `
    <rxa-docs-link
      docs="concepts/change-detection"
      source="apps/demos/src/app/features/concepts/view-vs-embedded-view"
    />

    <h2>Component view vs. embedded view</h2>
    <p class="text-muted">
      The smallest unit Angular checks is a whole component template. Both cards
      show the same product with a live price. On the left the price is bound in
      the component template and updated with
      <code>cdRef.detectChanges()</code>, so every row is checked again. On the
      right the price sits in an <code>*rxLet</code> embedded view, so only that
      row is checked.
    </p>

    <div class="card p-3 mb-3">
      <div class="toolbar">
        <button class="btn btn-primary" (click)="changePrice()">
          Change the price
        </button>
        <button class="btn btn-outline-secondary" (click)="reset()">
          Reset counters
        </button>
      </div>

      <div class="rxa-demo-columns">
        <section aria-labelledby="vev-component-title">
          <h3 class="column-title" id="vev-component-title">
            Component view: <code>cdRef.detectChanges()</code>
          </h3>
          <p class="summary" aria-live="polite">
            {{ summary('component') }}
          </p>
          <rxa-vev-component-view />
        </section>
        <section aria-labelledby="vev-embedded-title">
          <h3 class="column-title" id="vev-embedded-title">
            Embedded view: <code>*rxLet</code>
          </h3>
          <p class="summary" aria-live="polite">
            {{ summary('embedded') }}
          </p>
          <rxa-vev-embedded-view />
        </section>
      </div>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="product.component.ts" [code]="code" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        margin-bottom: 1rem;
      }
      .column-title {
        margin: 0 0 0.25rem;
        font-size: 1rem;
        font-weight: 600;
      }
      .summary {
        margin: 0 0 0.6rem;
        font-size: 0.875rem;
        color: var(--rxa-text-muted);
        min-height: 1.3rem;
      }
    `,
  ],
})
export class ViewVsEmbeddedViewComponent {
  private readonly tracker = inject(CheckTracker);
  private readonly feed = inject(PriceFeed);

  protected readonly code = VIEW_VS_EMBEDDED_VIEW_CODE;
  private readonly rows = DETAILS.length + 1;

  constructor() {
    this.tracker.settle();
  }

  protected summary(group: 'component' | 'embedded'): string {
    const actions = this.tracker.lastAction();
    if (Object.keys(actions).length === 0) {
      return 'Change the price to see which rows are checked.';
    }
    return `The last change checked ${actions[group] ?? 0} of ${this.rows} rows.`;
  }

  protected changePrice(): void {
    this.tracker.startAction();
    this.feed.next();
  }

  protected reset(): void {
    this.tracker.reset();
  }
}
