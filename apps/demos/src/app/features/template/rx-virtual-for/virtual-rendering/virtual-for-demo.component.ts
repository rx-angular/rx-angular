import {
  CdkVirtualScrollViewport,
  ScrollingModule,
} from '@angular/cdk/scrolling';
import { ScrollingModule as AutosizedScrollingModule } from '@angular/cdk-experimental/scrolling';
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
import { toObservable } from '@angular/core/rxjs-interop';
import { rxEffects } from '@rx-angular/state/effects';
import {
  AutoSizeVirtualScrollStrategy,
  DynamicSizeVirtualScrollStrategy,
  FixedSizeVirtualScrollStrategy,
  RxVirtualFor,
  RxVirtualScrollViewportComponent,
} from '@rx-angular/template/virtual-scrolling';
import { EMPTY, Subject, switchMap } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import {
  clampIndex,
  DemoItem,
  makeItems,
  Option,
  rowSize,
  SCROLL_STRATEGIES,
  ScrollStrategyName,
  STRATEGY_HINTS,
  VF_DEMO_STYLES,
  VfSegmentedComponent,
  VfSettingsComponent,
} from './vf-demo-kit';

type Lists = 'both' | 'rxa' | 'cdk';

const ITEM_COUNT = 1000;

const LISTS: Option<Lists>[] = [
  { id: 'both', label: 'Both' },
  { id: 'rxa', label: 'rxVirtualFor' },
  { id: 'cdk', label: 'cdkVirtualFor' },
];

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const SHOWCASE_CODE = `@Component({
  imports: [
    RxVirtualScrollViewportComponent,
    RxVirtualFor,
    FixedSizeVirtualScrollStrategy,
    ScrollingModule, // @angular/cdk/scrolling
  ],
  template: \`
    <!-- RxAngular: each row gets its own transform, the runway counts rows -->
    <rx-virtual-scroll-viewport
      [itemSize]="40"
      [runwayItems]="10"
      [runwayItemsOpposite]="2"
      (scrolledIndexChange)="rxIndex.set($event)"
    >
      <div
        class="row"
        *rxVirtualFor="
          let item of items;
          trackBy: 'id';
          strategy: 'normal';
          renderCallback: rendered$
        "
      >
        {{ item.title }}
      </div>
    </rx-virtual-scroll-viewport>

    <!-- Angular CDK: one container is moved, the buffer is set in pixels -->
    <cdk-virtual-scroll-viewport
      itemSize="40"
      minBufferPx="100"
      maxBufferPx="200"
      (scrolledIndexChange)="cdkIndex.set($event)"
    >
      <div class="row" *cdkVirtualFor="let item of items; trackBy: trackById">
        {{ item.title }}
      </div>
    </cdk-virtual-scroll-viewport>
  \`,
})
export class ShowcaseComponent {
  readonly items = makeItems(1_000);
  // emits after every finished render, the CDK has no equivalent
  readonly rendered$ = new Subject<DemoItem[]>();
  readonly rxIndex = signal(0);
  readonly cdkIndex = signal(0);
  readonly trackById = (index: number, item: DemoItem) => item.id;
}`;

@Component({
  selector: 'rxa-virtual-for-feature-showcase',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    ScrollingModule,
    AutosizedScrollingModule,
    RxVirtualFor,
    RxVirtualScrollViewportComponent,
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
      docs="concepts/how-virtual-scrolling-works"
      source="apps/demos/src/app/features/template/rx-virtual-for/virtual-rendering"
    />

    <h2>rxVirtualFor and cdkVirtualFor side by side</h2>
    <p class="text-muted">
      The same {{ itemLabel }} rows, rendered by RxAngular's
      <code>*rxVirtualFor</code> and by the Angular CDK's
      <code>*cdkVirtualFor</code>. Pick a scroll strategy, scroll both lists and
      compare the rendered rows and the scrolled index. Notice that the CDK has
      no dynamic size strategy, and that its autosize strategy reports no
      scrolled index and can't scroll to a row.
    </p>

    <div class="card p-3 mb-3">
      <div class="vf-toolbar">
        <rxa-vf-segmented
          label="Scroll strategy"
          [options]="scrollStrategies"
          [(value)]="scrollStrategy"
        />
        <rxa-vf-segmented label="Show" [options]="lists" [(value)]="show" />
        <form
          class="vf-scroll-to"
          (submit)="$event.preventDefault(); scrollTo(rowIndex.valueAsNumber)"
        >
          <label for="showcase-scroll-to">Scroll both lists to row</label>
          <span class="vf-scroll-to__row">
            <input
              #rowIndex
              id="showcase-scroll-to"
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

      <div class="columns" [class.columns--single]="show() !== 'both'">
        @if (show() !== 'cdk') {
          <section class="column rx-list" aria-labelledby="showcase-rx-title">
            <h3 id="showcase-rx-title" class="column__title">
              <code>*rxVirtualFor</code>
              <span class="badge">RxAngular</span>
            </h3>
            <dl class="vf-stats">
              <div class="rxa-stat vf-stat--accent">
                <dt>Rows in the DOM</dt>
                <dd>
                  {{ rxRendered() }} <small>of {{ itemLabel }}</small>
                </dd>
              </div>
              <div class="rxa-stat">
                <dt>
                  <code>scrolledIndex<wbr />Change</code>
                </dt>
                <dd>{{ rxIndex() }}</dd>
              </div>
            </dl>
            <div class="rxa-viewport-card list">
              @switch (scrollStrategy()) {
                @case ('fixed') {
                  <rx-virtual-scroll-viewport
                    [itemSize]="40"
                    [runwayItems]="runwayItems()"
                    [runwayItemsOpposite]="runwayItemsOpposite()"
                    (scrolledIndexChange)="rxIndex.set($event)"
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
                    (scrolledIndexChange)="rxIndex.set($event)"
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
                    (scrolledIndexChange)="rxIndex.set($event)"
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
          </section>
        }

        @if (show() !== 'rxa') {
          <section class="column cdk-list" aria-labelledby="showcase-cdk-title">
            <h3 id="showcase-cdk-title" class="column__title">
              <code>*cdkVirtualFor</code>
              <span class="badge">Angular CDK</span>
            </h3>
            <dl class="vf-stats">
              <div class="rxa-stat">
                <dt>Rows in the DOM</dt>
                <dd>
                  @if (scrollStrategy() === 'dynamic') {
                    –
                  } @else {
                    {{ cdkRendered() }} <small>of {{ itemLabel }}</small>
                  }
                </dd>
              </div>
              <div class="rxa-stat">
                <dt>
                  <code>scrolledIndex<wbr />Change</code>
                </dt>
                <dd>
                  @if (scrollStrategy() === 'fixed') {
                    {{ cdkIndex() }}
                  } @else {
                    <small>not reported</small>
                  }
                </dd>
              </div>
            </dl>
            <div class="rxa-viewport-card list">
              @switch (scrollStrategy()) {
                @case ('fixed') {
                  <cdk-virtual-scroll-viewport
                    class="cdk-viewport"
                    [itemSize]="40"
                    (scrolledIndexChange)="cdkIndex.set($event)"
                  >
                    <div
                      class="vrow vrow--fixed"
                      *cdkVirtualFor="let item of items; trackBy: trackById"
                    >
                      <ng-container
                        *ngTemplateOutlet="row; context: { $implicit: item }"
                      />
                    </div>
                  </cdk-virtual-scroll-viewport>
                }
                @case ('autosize') {
                  <cdk-virtual-scroll-viewport class="cdk-viewport" autosize>
                    <div
                      class="vrow vrow--auto"
                      *cdkVirtualFor="let item of items; trackBy: trackById"
                    >
                      <ng-container
                        *ngTemplateOutlet="
                          row;
                          context: { $implicit: item, body: true }
                        "
                      />
                    </div>
                  </cdk-virtual-scroll-viewport>
                }
                @default {
                  <div class="missing">
                    <p>
                      The CDK has no dynamic size strategy. Its closest match is
                      the experimental autosize strategy.
                    </p>
                  </div>
                }
              }
            </div>
          </section>
        }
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
      <rxa-code title="showcase.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    VF_DEMO_STYLES,
    `
      .columns {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1rem;
        margin-top: 0.75rem;
      }
      .columns--single {
        grid-template-columns: minmax(0, 1fr);
      }
      @media (max-width: 640px) {
        .columns {
          grid-template-columns: minmax(0, 1fr);
        }
      }
      .column {
        min-width: 0;
      }
      .column__title {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
        margin: 0;
        font-size: 1rem;
      }
      .column .vf-stats {
        margin: 0.5rem 0;
      }
      .list {
        position: relative;
        height: 400px;
      }
      .cdk-viewport {
        height: 100%;
      }
      .missing {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 100%;
        padding: 1.5rem;
        background: var(--rxa-surface-2);
        text-align: center;
      }
      .missing p {
        margin: 0;
        max-width: 28ch;
        font-size: 0.875rem;
        color: var(--rxa-text-muted);
      }
    `,
  ],
})
export class VirtualForDemoComponent {
  protected readonly exampleCode = SHOWCASE_CODE;
  protected readonly itemCount = ITEM_COUNT;
  protected readonly itemLabel = ITEM_COUNT.toLocaleString('en-US');
  protected readonly items = makeItems(ITEM_COUNT);
  protected readonly rowSize = rowSize;
  protected readonly scrollStrategies = SCROLL_STRATEGIES;
  protected readonly lists = LISTS;

  protected readonly scrollStrategy = signal<ScrollStrategyName>('fixed');
  protected readonly show = signal<Lists>('both');
  protected readonly runwayItems = signal(10);
  protected readonly runwayItemsOpposite = signal(2);
  protected readonly renderStrategy = signal('normal');
  protected readonly hint = computed(
    () => STRATEGY_HINTS[this.scrollStrategy()],
  );

  protected readonly rendered$ = new Subject<DemoItem[]>();
  protected readonly rxRendered = signal(0);
  protected readonly rxIndex = signal(0);
  protected readonly cdkRendered = signal(0);
  protected readonly cdkIndex = signal(0);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly rxViewport = viewChild(RxVirtualScrollViewportComponent);
  private readonly cdkViewport = viewChild(CdkVirtualScrollViewport);

  protected readonly trackById = (_: number, item: DemoItem) => item.id;

  constructor() {
    rxEffects(({ register }) => {
      // count the DOM, not the data, once rxVirtualFor finished a render
      register(this.rendered$, () =>
        this.rxRendered.set(
          this.host.nativeElement.querySelectorAll('.rx-list .vrow').length,
        ),
      );
      register(
        toObservable(this.cdkViewport).pipe(
          switchMap((viewport) => viewport?.renderedRangeStream ?? EMPTY),
        ),
        ({ start, end }) => this.cdkRendered.set(end - start),
      );
    });
  }

  scrollTo(value: number): void {
    const index = clampIndex(value, ITEM_COUNT);
    if (index === null) {
      return;
    }
    this.rxViewport()?.scrollToIndex(index);
    // the CDK autosize strategy does not support scrollToIndex
    if (this.scrollStrategy() === 'fixed') {
      this.cdkViewport()?.scrollToIndex(index);
    }
  }
}
