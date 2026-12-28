import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  signal,
  viewChild,
} from '@angular/core';
import {
  AutoSizeVirtualScrollStrategy,
  DynamicSizeVirtualScrollStrategy,
  FixedSizeVirtualScrollStrategy,
  RxVirtualFor,
  RxVirtualScrollViewportComponent,
} from '@rx-angular/template/virtual-scrolling';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import {
  clampIndex,
  makeItems,
  Option,
  rowSize,
  SCROLL_STRATEGIES,
  ScrollStrategyName,
  VF_DEMO_STYLES,
  VfSegmentedComponent,
} from './vf-demo-kit';

const ITEM_COUNT = 1000;
const INITIAL_INDEX = 250;

const BEHAVIORS: Option<ScrollBehavior>[] = [
  { id: 'auto', label: 'Jump' },
  { id: 'smooth', label: 'Smooth' },
];

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const SCROLL_TO_CODE = `@Component({
  imports: [
    RxVirtualScrollViewportComponent,
    RxVirtualFor,
    AutoSizeVirtualScrollStrategy,
  ],
  template: \`
    <rx-virtual-scroll-viewport
      autosize
      [initialScrollIndex]="250"
      (scrolledIndexChange)="scrolledIndex.set($event)"
    >
      <div class="row" *rxVirtualFor="let item of items; trackBy: 'id'">
        {{ item.title }}
      </div>
    </rx-virtual-scroll-viewport>
  \`,
})
export class ScrollToComponent {
  readonly items = makeItems(1_000);
  readonly scrolledIndex = signal(0);
  private readonly viewport = viewChild.required(
    RxVirtualScrollViewportComponent,
  );

  scrollTo(index: number, behavior: ScrollBehavior) {
    // works with every strategy, autosize included
    this.viewport().scrollToIndex(index, behavior);
  }
}`;

@Component({
  selector: 'rxa-virtual-for-scroll-to',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    RxVirtualFor,
    RxVirtualScrollViewportComponent,
    FixedSizeVirtualScrollStrategy,
    DynamicSizeVirtualScrollStrategy,
    AutoSizeVirtualScrollStrategy,
    CodeHighlightComponent,
    DocsLinkComponent,
    VfSegmentedComponent,
  ],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-virtual-scroll-viewport"
      source="apps/demos/src/app/features/template/rx-virtual-for/virtual-rendering"
    />

    <h2>rxVirtualFor: scroll to an item</h2>
    <p class="text-muted">
      <code>scrollToIndex()</code> moves the viewport to any of the
      {{ itemLabel }} rows, even ones that were never rendered, and
      <code>initialScrollIndex</code> sets the first row on load: this list
      starts at row {{ initialIndex }}. Type a row and scroll to it, then
      compare the strategies: it lands on the row with autosize too, where the
      row heights are only known once they render.
    </p>

    <div class="card p-3 mb-3">
      <div class="vf-toolbar">
        <form
          class="vf-scroll-to"
          (submit)="$event.preventDefault(); scrollTo(rowIndex.valueAsNumber)"
        >
          <label for="scroll-to-index">Row index</label>
          <span class="vf-scroll-to__row">
            <input
              #rowIndex
              id="scroll-to-index"
              class="rxa-demo-input"
              type="number"
              min="0"
              [max]="itemCount - 1"
              value="700"
            />
            <button type="submit" class="btn btn-sm btn-primary">
              Scroll to
            </button>
          </span>
        </form>
        <div class="jumps" role="group" aria-label="Scroll to a row">
          <button
            type="button"
            class="btn btn-sm btn-outline-secondary"
            (click)="scrollTo(0)"
          >
            First row
          </button>
          <button
            type="button"
            class="btn btn-sm btn-outline-secondary"
            (click)="scrollTo(itemCount - 1)"
          >
            Last row
          </button>
        </div>
        <rxa-vf-segmented
          label="Scroll strategy"
          [options]="scrollStrategies"
          [(value)]="scrollStrategy"
        />
        <rxa-vf-segmented
          label="Behavior"
          [options]="behaviors"
          [(value)]="behavior"
        />
      </div>

      <dl class="vf-stats">
        <div class="rxa-stat vf-stat--accent">
          <dt>
            <code>scrolledIndex<wbr />Change</code>
          </dt>
          <dd>{{ scrolledIndex() }}</dd>
        </div>
        <div class="rxa-stat">
          <dt>Last target</dt>
          <dd>{{ target() ?? '–' }}</dd>
        </div>
      </dl>

      <div class="rxa-viewport-card list">
        @switch (scrollStrategy()) {
          @case ('fixed') {
            <rx-virtual-scroll-viewport
              [itemSize]="40"
              [initialScrollIndex]="initialIndex"
              (scrolledIndexChange)="scrolledIndex.set($event)"
            >
              <div
                class="vrow vrow--fixed"
                [class.vrow--target]="item.id === target()"
                *rxVirtualFor="let item of items; trackBy: 'id'"
              >
                <ng-container
                  *ngTemplateOutlet="row; context: { $implicit: item }"
                />
              </div>
            </rx-virtual-scroll-viewport>
          }
          @case ('dynamic') {
            <rx-virtual-scroll-viewport
              [dynamic]="rowSize"
              [initialScrollIndex]="initialIndex"
              (scrolledIndexChange)="scrolledIndex.set($event)"
            >
              <div
                class="vrow vrow--dynamic"
                [class.vrow--tall]="item.note"
                [class.vrow--target]="item.id === target()"
                *rxVirtualFor="let item of items; trackBy: 'id'"
              >
                <ng-container
                  *ngTemplateOutlet="
                    row;
                    context: { $implicit: item, note: true }
                  "
                />
              </div>
            </rx-virtual-scroll-viewport>
          }
          @case ('autosize') {
            <rx-virtual-scroll-viewport
              autosize
              [initialScrollIndex]="initialIndex"
              (scrolledIndexChange)="scrolledIndex.set($event)"
            >
              <div
                class="vrow vrow--auto"
                [class.vrow--target]="item.id === target()"
                *rxVirtualFor="let item of items; trackBy: 'id'"
              >
                <ng-container
                  *ngTemplateOutlet="
                    row;
                    context: { $implicit: item, body: true }
                  "
                />
              </div>
            </rx-virtual-scroll-viewport>
          }
        }
      </div>
      <p class="vf-hint mt-2 mb-0">
        The target row is highlighted. Switching the strategy creates a new
        viewport, which starts at <code>initialScrollIndex</code> again.
      </p>
    </div>

    <ng-template #row let-item let-note="note" let-body="body">
      <span class="vrow__id">#{{ item.id }}</span>
      <span class="vrow__title">{{ item.title }}</span>
      @if (note && item.note) {
        <span class="vrow__note">{{ item.note }}</span>
      }
      @if (body) {
        <span class="vrow__body">{{ item.body }}</span>
      }
    </ng-template>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="scroll-to.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    VF_DEMO_STYLES,
    `
      .jumps {
        display: flex;
        gap: 0.4rem;
      }
      .list {
        position: relative;
        height: 400px;
      }
      .vrow--target {
        background: var(--rxa-info-bg);
      }
    `,
  ],
})
export class VirtualForScrollToDemoComponent {
  protected readonly exampleCode = SCROLL_TO_CODE;
  protected readonly itemCount = ITEM_COUNT;
  protected readonly itemLabel = ITEM_COUNT.toLocaleString('en-US');
  protected readonly initialIndex = INITIAL_INDEX;
  protected readonly items = makeItems(ITEM_COUNT);
  protected readonly rowSize = rowSize;
  protected readonly scrollStrategies = SCROLL_STRATEGIES;
  protected readonly behaviors = BEHAVIORS;

  protected readonly scrollStrategy = signal<ScrollStrategyName>('autosize');
  protected readonly behavior = signal<ScrollBehavior>('auto');
  protected readonly scrolledIndex = signal(0);
  protected readonly target = signal<number | null>(null);

  private readonly viewport = viewChild(RxVirtualScrollViewportComponent);

  scrollTo(value: number): void {
    const index = clampIndex(value, ITEM_COUNT);
    if (index === null) {
      return;
    }
    this.target.set(index);
    this.viewport()?.scrollToIndex(index, this.behavior());
  }
}
