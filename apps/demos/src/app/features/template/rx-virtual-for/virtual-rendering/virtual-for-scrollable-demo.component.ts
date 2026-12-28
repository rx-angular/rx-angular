import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxEffects } from '@rx-angular/state/effects';
import {
  AutoSizeVirtualScrollStrategy,
  DynamicSizeVirtualScrollStrategy,
  FixedSizeVirtualScrollStrategy,
  ListRange,
  RxVirtualFor,
  RxVirtualScrollElementDirective,
  RxVirtualScrollViewportComponent,
} from '@rx-angular/template/virtual-scrolling';
import { Subject } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import {
  clampIndex,
  DemoItem,
  formatRange,
  makeItems,
  rowSize,
  SCROLL_STRATEGIES,
  ScrollStrategyName,
  STRATEGY_HINTS,
  VF_DEMO_STYLES,
  VfSegmentedComponent,
  VfSettingsComponent,
} from './vf-demo-kit';

const ITEM_COUNT = 1000;

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const CUSTOM_SCROLL_CODE = `@Component({
  imports: [
    RxVirtualScrollElementDirective,
    RxVirtualScrollViewportComponent,
    RxVirtualFor,
    FixedSizeVirtualScrollStrategy,
  ],
  template: \`
    <!-- the outer element scrolls, not the viewport -->
    <div class="scroller" rxVirtualScrollElement>
      <header>Content before the list</header>

      <rx-virtual-scroll-viewport
        [itemSize]="40"
        (visibleRange)="visibleRange.set($event)"
      >
        <div
          class="row"
          *rxVirtualFor="
            let item of items;
            trackBy: 'id';
            renderCallback: rendered$
          "
        >
          {{ item.title }}
        </div>
      </rx-virtual-scroll-viewport>

      <footer>Content after the list</footer>
    </div>
  \`,
  styles: \`
    .scroller {
      height: 440px; /* the scroll element needs a height */
    }
    rx-virtual-scroll-viewport {
      position: relative; /* the rows are positioned inside it */
    }
  \`,
})
export class CustomScrollComponent {
  readonly items = makeItems(1_000);
  readonly visibleRange = signal<ListRange>({ start: 0, end: 0 });
  readonly rendered$ = new Subject<DemoItem[]>();
}`;

@Component({
  selector: 'rxa-virtual-for-scrollable',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    RxVirtualFor,
    RxVirtualScrollViewportComponent,
    RxVirtualScrollElementDirective,
    FixedSizeVirtualScrollStrategy,
    DynamicSizeVirtualScrollStrategy,
    AutoSizeVirtualScrollStrategy,
    CodeHighlightComponent,
    DocsLinkComponent,
    VfSegmentedComponent,
    VfSettingsComponent,
  ],
  template: `
    <rxa-docs-link
      docs="packages/template/how-to/virtual-scroll-recipes#use-a-custom-scroll-element"
      source="apps/demos/src/app/features/template/rx-virtual-for/virtual-rendering"
    />

    <h2>rxVirtualFor in a custom scroll element</h2>
    <p class="text-muted">
      The box below has <code>rxVirtualScrollElement</code>, so the box scrolls
      and the list is just one part of it, between a header and a footer. Scroll
      the box down into the footer or back up to the header and watch the rows
      in the DOM: while the list is out of view, it keeps only the smaller of
      <code>runwayItems</code> and <code>runwayItemsOpposite</code>.
    </p>

    <div class="card p-3 mb-3">
      <div class="vf-toolbar">
        <rxa-vf-segmented
          label="Scroll strategy"
          [options]="scrollStrategies"
          [(value)]="scrollStrategy"
        />
        <form
          class="vf-scroll-to"
          (submit)="$event.preventDefault(); scrollTo(rowIndex.valueAsNumber)"
        >
          <label for="custom-scroll-to">Row index</label>
          <span class="vf-scroll-to__row">
            <input
              #rowIndex
              id="custom-scroll-to"
              class="rxa-demo-input"
              type="number"
              min="0"
              [max]="itemCount - 1"
              value="500"
            />
            <button type="submit" class="btn btn-sm btn-outline-primary">
              Scroll to
            </button>
          </span>
        </form>
      </div>

      <p class="vf-hint">
        <code>{{ hint().code }}</code
        >: {{ hint().text }}
      </p>

      <rxa-vf-settings
        [(runwayItems)]="runwayItems"
        [(runwayItemsOpposite)]="runwayItemsOpposite"
        [(strategy)]="renderStrategy"
      />

      <dl class="vf-stats">
        <div class="rxa-stat vf-stat--accent">
          <dt>Rows in the DOM</dt>
          <dd>
            {{ domRows() }} <small>of {{ itemLabel }}</small>
          </dd>
        </div>
        <div class="rxa-stat">
          <dt><code>visibleRange</code></dt>
          <dd>{{ formatRange(visibleRange()) }}</dd>
        </div>
        <div class="rxa-stat">
          <dt>
            <code>scrolledIndex<wbr />Change</code>
          </dt>
          <dd>{{ scrolledIndex() }}</dd>
        </div>
      </dl>

      <div
        class="scroller rxa-viewport-card"
        rxVirtualScrollElement
        tabindex="0"
        aria-label="Scroll box with content before and after the list"
      >
        <header class="outside">
          <strong>Content before the list</strong>
          <span
            >A page header, filters or anything else. It scrolls away with the
            box.</span
          >
        </header>

        @switch (scrollStrategy()) {
          @case ('fixed') {
            <rx-virtual-scroll-viewport
              [itemSize]="40"
              [runwayItems]="runwayItems()"
              [runwayItemsOpposite]="runwayItemsOpposite()"
              (visibleRange)="visibleRange.set($event)"
              (scrolledIndexChange)="scrolledIndex.set($event)"
            >
              <div
                class="vrow vrow--fixed"
                *rxVirtualFor="
                  let item of items;
                  trackBy: 'id';
                  strategy: renderStrategy();
                  renderCallback: rendered$
                "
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
              [runwayItems]="runwayItems()"
              [runwayItemsOpposite]="runwayItemsOpposite()"
              (visibleRange)="visibleRange.set($event)"
              (scrolledIndexChange)="scrolledIndex.set($event)"
            >
              <div
                class="vrow vrow--dynamic"
                [class.vrow--tall]="item.note"
                *rxVirtualFor="
                  let item of items;
                  trackBy: 'id';
                  strategy: renderStrategy();
                  renderCallback: rendered$
                "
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
              [runwayItems]="runwayItems()"
              [runwayItemsOpposite]="runwayItemsOpposite()"
              (visibleRange)="visibleRange.set($event)"
              (scrolledIndexChange)="scrolledIndex.set($event)"
            >
              <div
                class="vrow vrow--auto"
                *rxVirtualFor="
                  let item of items;
                  trackBy: 'id';
                  strategy: renderStrategy();
                  renderCallback: rendered$
                "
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

        <footer class="outside outside--after">
          <strong>Content after the list</strong>
          <span
            >Scroll down here until the list is out of view, then check the rows
            in the DOM.</span
          >
        </footer>
      </div>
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
      <rxa-code title="custom-scroll.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    VF_DEMO_STYLES,
    `
      .scroller {
        height: 440px;
      }
      .scroller:focus-visible {
        outline: 2px solid var(--rxa-brand-text);
        outline-offset: 2px;
      }
      rx-virtual-scroll-viewport {
        position: relative;
      }
      .outside {
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 0.25rem;
        min-height: 160px;
        padding: 1rem 1.25rem;
        background: var(--rxa-surface-2);
        border-bottom: 1px solid var(--rxa-border);
        font-size: 0.875rem;
        color: var(--rxa-text-muted);
      }
      .outside strong {
        color: var(--rxa-text);
        font-size: 1rem;
      }
      .outside--after {
        min-height: 520px;
        justify-content: flex-start;
        border-top: 1px solid var(--rxa-border);
        border-bottom: 0;
      }
    `,
  ],
})
export class VirtualForCustomScrollableDemoComponent {
  protected readonly exampleCode = CUSTOM_SCROLL_CODE;
  protected readonly itemCount = ITEM_COUNT;
  protected readonly itemLabel = ITEM_COUNT.toLocaleString('en-US');
  protected readonly items = makeItems(ITEM_COUNT);
  protected readonly rowSize = rowSize;
  protected readonly formatRange = formatRange;
  protected readonly scrollStrategies = SCROLL_STRATEGIES;

  protected readonly scrollStrategy = signal<ScrollStrategyName>('fixed');
  protected readonly runwayItems = signal(10);
  protected readonly runwayItemsOpposite = signal(2);
  protected readonly renderStrategy = signal('normal');
  protected readonly hint = computed(
    () => STRATEGY_HINTS[this.scrollStrategy()],
  );

  protected readonly rendered$ = new Subject<DemoItem[]>();
  protected readonly domRows = signal(0);
  protected readonly visibleRange = signal<ListRange>({ start: 0, end: 0 });
  protected readonly scrolledIndex = signal(0);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly viewport = viewChild(RxVirtualScrollViewportComponent);

  constructor() {
    rxEffects(({ register }) => {
      // count the DOM, not the data, once rxVirtualFor finished a render
      register(this.rendered$, () =>
        this.domRows.set(
          this.host.nativeElement.querySelectorAll('.vrow').length,
        ),
      );
    });
  }

  scrollTo(value: number): void {
    const index = clampIndex(value, ITEM_COUNT);
    if (index !== null) {
      this.viewport()?.scrollToIndex(index);
    }
  }
}
