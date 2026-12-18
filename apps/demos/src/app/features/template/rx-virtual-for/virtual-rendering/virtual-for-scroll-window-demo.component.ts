import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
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
  RxVirtualScrollViewportComponent,
  RxVirtualScrollWindowDirective,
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
const WINDOW_CODE = `@Component({
  imports: [
    RxVirtualScrollWindowDirective, // scrollWindow
    RxVirtualScrollViewportComponent,
    RxVirtualFor,
    FixedSizeVirtualScrollStrategy,
  ],
  template: \`
    <!-- the page scrolls: no fixed height, no scroll box -->
    <rx-virtual-scroll-viewport
      scrollWindow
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
  \`,
  styles: \`
    rx-virtual-scroll-viewport {
      position: relative; /* the rows are positioned inside it */
    }
  \`,
})
export class WindowScrollComponent {
  readonly items = makeItems(1_000);
  readonly visibleRange = signal<ListRange>({ start: 0, end: 0 });
  readonly rendered$ = new Subject<DemoItem[]>();
}`;

@Component({
  selector: 'rxa-virtual-for-scroll-window',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    RxVirtualFor,
    RxVirtualScrollViewportComponent,
    RxVirtualScrollWindowDirective,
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
      docs="packages/template/how-to/virtual-scroll-recipes#scroll-with-the-window"
      source="apps/demos/src/app/features/template/rx-virtual-for/virtual-rendering"
    />

    <h2>rxVirtualFor with window scrolling</h2>
    <p class="text-muted">
      With <code>scrollWindow</code> the list has no scroll box of its own: the
      page scrolls, as most phone layouts expect. Scroll this page down through
      the {{ itemLabel }} rows and watch the bar that sticks to the bottom of
      the screen: the rows in the DOM stay at about one screen plus the runway.
    </p>

    <section class="card p-3 mb-3">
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
          <label for="window-scroll-to">Row index</label>
          <span class="vf-scroll-to__row">
            <input
              #rowIndex
              id="window-scroll-to"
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
    </section>

    <div class="rxa-viewport-card list">
      @switch (scrollStrategy()) {
        @case ('fixed') {
          <rx-virtual-scroll-viewport
            scrollWindow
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
            scrollWindow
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
            scrollWindow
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
    </div>

    <div class="sticky-stats">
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
      <button
        type="button"
        class="btn btn-sm btn-outline-secondary"
        (click)="scrollTo(0)"
      >
        Back to the first row
      </button>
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
      <rxa-code title="window-scroll.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    VF_DEMO_STYLES,
    `
      .sticky-stats {
        position: sticky;
        bottom: 0;
        z-index: 2;
        margin-top: 0.5rem;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem 0.75rem;
        padding: 0.5rem 0;
        background: var(--rxa-bg);
      }
      .sticky-stats .vf-stats {
        flex: 1 1 320px;
        margin: 0;
      }
      .list {
        overflow: visible;
      }
      rx-virtual-scroll-viewport {
        position: relative;
      }
    `,
  ],
})
export class VirtualForScrollWindowDemoComponent {
  protected readonly exampleCode = WINDOW_CODE;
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
    // In the app shell, let the page grow and scroll instead of the content pane.
    const doc = inject(DOCUMENT);
    doc.documentElement.classList.add('window-scrolling');
    inject(DestroyRef).onDestroy(() =>
      doc.documentElement.classList.remove('window-scrolling'),
    );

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
