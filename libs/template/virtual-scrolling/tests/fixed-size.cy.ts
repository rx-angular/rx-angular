import {
  CollectionViewer as CdkCollectionViewer,
  DataSource as CdkDataSource,
} from '@angular/cdk/collections';
import {
  Component,
  ErrorHandler,
  input,
  NgIterable,
  output,
  Type,
} from '@angular/core';
import { By } from '@angular/platform-browser';
import { RxStrategyNames } from '@rx-angular/cdk/render-strategies';
import { createOutputSpy, mount } from 'cypress/angular';
import {
  BehaviorSubject,
  config as rxjsConfig,
  connectable,
  Observable,
  ReplaySubject,
  Subject,
  Subscription,
} from 'rxjs';
import {
  FixedSizeVirtualScrollStrategy,
  ListRange,
  RxVirtualFor,
  RxVirtualForCollectionViewer,
  RxVirtualForDataSource,
  RxVirtualScrollElementDirective,
  RxVirtualScrollStrategy,
  RxVirtualScrollViewportComponent,
  RxVirtualScrollWindowDirective,
} from '../src/index';
import { DEFAULT_ITEM_SIZE } from '../src/lib/virtual-scroll.config';
import {
  defaultItemLength,
  defaultMountConfig,
  describeSourceError,
  expectItemOffset,
  expectVisibleRangeStartToEqualScrolledIndex,
  generateItems,
  getDefaultMountConfig,
  getViewportComponent,
  Item,
  VirtualScrollMountConfig,
} from './fixtures';

const testComponentImports = [
  RxVirtualScrollViewportComponent,
  RxVirtualFor,
  FixedSizeVirtualScrollStrategy,
  RxVirtualScrollWindowDirective,
  RxVirtualScrollElementDirective,
];

@Component({
  template: `<rx-virtual-scroll-viewport
    (scrolledIndexChange)="scrolledIndex.emit($event)"
    (viewRange)="viewRange.emit($event)"
    (visibleRange)="visibleRange.emit($event)"
    data-cy="viewport"
    [style.height.px]="containerHeight()"
    [runwayItems]="runwayItems()"
    [runwayItemsOpposite]="runwayItemsOpposite()"
    [appendOnly]="appendOnly()"
    [itemSize]="itemSize()"
    [keepScrolledIndexOnPrepend]="keepScrolledIndexOnPrepend()"
  >
    <div
      [style.height.px]="itemSize()"
      *rxVirtualFor="
        let item of items();
        renderCallback: renderCallback();
        templateCacheSize: viewCache();
        strategy: strategy();
        trackBy: trackBy()
      "
      [attr.data-cy]="'item'"
    >
      <div>{{ item.id }}</div>
      @if (showItemDescription() && item.description) {
        <div>{{ item.description }}</div>
      }
    </div>
  </rx-virtual-scroll-viewport>`,
  imports: testComponentImports,
})
class FixedSizeTestComponent {
  containerHeight = input.required<number>();
  runwayItems = input.required<number>();
  runwayItemsOpposite = input.required<number>();
  viewCache = input.required<number>();
  trackBy = input.required<keyof Item | ((idx: number, i: Item) => unknown)>();
  itemSize = input.required<number>();
  keepScrolledIndexOnPrepend = input(false);
  strategy = input.required<
    RxStrategyNames<string> | Observable<RxStrategyNames<string>>
  >();
  items = input.required<
    Observable<NgIterable<Item>> | NgIterable<Item> | null | undefined
  >();
  renderCallback = input.required<Subject<any>>();
  showItemDescription = input.required<boolean>();
  appendOnly = input(false);
  viewRange = output<ListRange>();
  visibleRange = output<ListRange>();
  scrolledIndex = output<number>();
}

@Component({
  template: ` <div
    rxVirtualScrollElement
    style="height: ${defaultMountConfig.containerHeight}px; width: 100vw;"
  >
    <div style="height: 50px;">Content Before</div>
    <rx-virtual-scroll-viewport
      (scrolledIndexChange)="scrolledIndex.emit($event)"
      (viewRange)="viewRange.emit($event)"
      (visibleRange)="visibleRange.emit($event)"
      data-cy="viewport"
      [style.height.px]="containerHeight()"
      [runwayItems]="runwayItems()"
      [runwayItemsOpposite]="runwayItemsOpposite()"
      [appendOnly]="appendOnly()"
      [itemSize]="itemSize()"
      [keepScrolledIndexOnPrepend]="keepScrolledIndexOnPrepend()"
    >
      <div
        [style.height.px]="itemSize()"
        *rxVirtualFor="
          let item of items();
          renderCallback: renderCallback();
          templateCacheSize: viewCache();
          strategy: strategy();
          trackBy: trackBy()
        "
        [attr.data-cy]="'item'"
      >
        {{ item.id }}
      </div>
    </rx-virtual-scroll-viewport>
    <div style="height: 25px;">Content After</div>
  </div>`,
  imports: testComponentImports,
})
class FixedSizeCustomScrollElementTestComponent extends FixedSizeTestComponent {}

@Component({
  template: `
    <div style="height: 50px;">Content Before</div>
    <rx-virtual-scroll-viewport
      scrollWindow
      (scrolledIndexChange)="scrolledIndex.emit($event)"
      (viewRange)="viewRange.emit($event)"
      (visibleRange)="visibleRange.emit($event)"
      data-cy="viewport"
      [style.height.px]="containerHeight()"
      [runwayItems]="runwayItems()"
      [runwayItemsOpposite]="runwayItemsOpposite()"
      [appendOnly]="appendOnly()"
      [itemSize]="itemSize()"
      [keepScrolledIndexOnPrepend]="keepScrolledIndexOnPrepend()"
    >
      <div
        [style.height.px]="itemSize()"
        *rxVirtualFor="
          let item of items();
          renderCallback: renderCallback();
          templateCacheSize: viewCache();
          strategy: strategy();
          trackBy: trackBy()
        "
        [attr.data-cy]="'item'"
      >
        {{ item.id }}
      </div>
    </rx-virtual-scroll-viewport>
    <div style="height: 25px;">Content After</div>
  `,
  imports: testComponentImports,
})
class FixedSizeWindowScrollTestComponent extends FixedSizeTestComponent {}

/**
 * a minimal 3rd party scroll strategy which doesn't implement `visibleRange$`
 */
class CustomScrollStrategy extends RxVirtualScrollStrategy<Item> {
  readonly scrolledIndex$ = new Subject<number>();
  readonly renderedRange$ = new Subject<ListRange>();
  readonly contentSize$ = new Subject<number>();
  attach(): void {}
  detach(): void {}
  scrollToIndex(): void {}
}

function mountFixedSize(
  config?: VirtualScrollMountConfig<Item>,
  type: Type<FixedSizeTestComponent> = FixedSizeTestComponent,
) {
  const {
    runwayItems,
    runwayItemsOpposite,
    viewCache,
    items,
    trackBy,
    itemSize,
    strategy,
    containerHeight,
    showItemDescription,
    appendOnly,
    keepScrolledIndexOnPrepend,
  } = {
    ...getDefaultMountConfig(),
    showItemDescription: false,
    ...(config ?? {}),
  };
  const renderCallback$ = new Subject<Item[]>();
  const renderCallbackSpy = createOutputSpy<Item[]>('renderCallback');
  renderCallback$.subscribe((rendered) => renderCallbackSpy.emit(rendered));
  return mount(type, {
    componentProperties: {
      containerHeight,
      runwayItems,
      runwayItemsOpposite,
      viewCache,
      trackBy,
      itemSize,
      strategy,
      items,
      showItemDescription,
      keepScrolledIndexOnPrepend,
      renderCallback: renderCallback$,
      appendOnly,
      viewRange: createOutputSpy<ListRange>('viewRange'),
      visibleRange: createOutputSpy<ListRange>('visibleRange'),
      scrolledIndex: createOutputSpy<number>('scrolledIndex'),
    },
  });
}

const renderError = new Error('render error');
let renderErrorHandler: ErrorHandler;

@Component({
  template: `<rx-virtual-scroll-viewport
    [itemSize]="20"
    style="display: block; height: 200px"
  >
    <div class="item" *rxVirtualFor="let item of items$">{{ show(item) }};</div>
  </rx-virtual-scroll-viewport>`,
  imports: testComponentImports,
  providers: [{ provide: ErrorHandler, useFactory: () => renderErrorHandler }],
})
class RenderErrorTestComponent {
  items$ = new BehaviorSubject<number[]>([1]);

  show(item: number): number {
    // item 2 throws only while the list has 4 items
    if (item === 2 && this.items$.value.length === 4) {
      throw renderError;
    }
    return item;
  }
}

describe('render errors', () => {
  let onUnhandledError: typeof rxjsConfig.onUnhandledError;
  let unhandledErrors: unknown[];

  beforeEach(() => {
    onUnhandledError = rxjsConfig.onUnhandledError;
    unhandledErrors = [];
    rxjsConfig.onUnhandledError = (e) => unhandledErrors.push(e);
  });

  afterEach(() => {
    rxjsConfig.onUnhandledError = onUnhandledError;
  });

  it('reports a render error and renders the next value', () => {
    const handleError = cy.stub();
    renderErrorHandler = { handleError };
    const expectItems = (text: string) =>
      cy
        .get('.item')
        .should(($items) =>
          expect(
            [...$items].map((el) => el.textContent.trim()).join(''),
          ).to.equal(text),
        );

    mount(RenderErrorTestComponent).then(({ component }) => {
      expectItems('1;');

      cy.then(() => component.items$.next([1, 2, 3, 4]));
      // the failing item does not cancel the other items of that render
      expectItems('1;3;4;').then(() => {
        expect(handleError).to.have.been.calledOnceWith(renderError);
      });

      cy.then(() => component.items$.next([1, 2, 3, 4, 5]));
      expectItems('1;2;3;4;5;');

      cy.then(() => component.items$.next([1, 3, 5]));
      expectItems('1;3;5;').then(() => {
        expect(handleError).to.have.callCount(1);
        expect(unhandledErrors).to.deep.equal([]);
      });
    });
  });
});

describe('viewport', () => {
  it('has proper runway height', () => {
    const { itemSize } = defaultMountConfig;
    mountFixedSize().then(({ fixture }) => {
      fixture.detectChanges();
      const sentinel = fixture.debugElement.query(
        By.css('.rx-virtual-scroll__sentinel'),
      );
      cy.get('@renderCallback').should('have.been.called');
      expect((sentinel.nativeElement as HTMLElement).style.transform).eq(
        `translate(0px, ${defaultItemLength * itemSize - 1}px)`,
      );
    });
  });
  it('change runway height on item changes', () => {
    const { itemSize } = defaultMountConfig;
    mountFixedSize().then(({ fixture }) => {
      const component = fixture.componentInstance;
      const items = component.items() as Item[];
      items.push(...generateItems(1));
      fixture.componentRef.setInput('items', [...items]);
      fixture.detectChanges();
      const sentinel = fixture.debugElement.query(
        By.css('.rx-virtual-scroll__sentinel'),
      );
      expect((sentinel.nativeElement as HTMLElement).style.transform).eq(
        `translate(0px, ${items.length * itemSize - 1}px)`,
      );
      items.splice(0, 1);
      fixture.componentRef.setInput('items', [...items]);
      fixture.detectChanges();
      expect((sentinel.nativeElement as HTMLElement).style.transform).eq(
        `translate(0px, ${items.length * itemSize - 1}px)`,
      );
    });
  });
});

describe('rendering, scrolling & positioning', () => {
  it('displays nothing', () => {
    mountFixedSize().then(({ fixture }) => {
      fixture.componentRef.setInput('items', []);
      fixture.detectChanges();
      cy.get('[data-cy=item]').should('have.length', 0);
      fixture.componentRef.setInput('items', null);
      fixture.detectChanges();
      cy.get('[data-cy=item]').should('have.length', 0);
      fixture.componentRef.setInput('items', undefined);
      fixture.detectChanges();
      cy.get('[data-cy=item]').should('have.length', 0);
    });
  });
  it('displays and positions items', () => {
    mountFixedSize().then(({ component }) => {
      const { itemSize, runwayItemsOpposite, containerHeight } =
        defaultMountConfig;
      const items = component.items() as Item[];
      const expectedEnd = containerHeight / itemSize + runwayItemsOpposite;
      cy.get('[data-cy=item]').should('have.length', expectedEnd);
      let position = 0;
      cy.get('[data-cy=item]').each((element) => {
        expect(element.css('position')).to.be.eq('absolute');
        expect(element.attr('style')).to.contain(`translateY(${position}px)`);
        position += 50;
      });
      cy.get('@scrolledIndex').should('have.been.calledWith', 0);
      cy.get('@viewRange').should('have.been.calledWith', {
        start: 0,
        end: expectedEnd,
      });
      cy.get('@renderCallback').should(
        'have.been.calledWith',
        items.filter((v, i) => i < expectedEnd),
      );
    });
  });

  it('displays and positions items with different sizes', () => {
    const config: VirtualScrollMountConfig<Item> = {
      itemSize: 20,
    };
    mountFixedSize(config).then(({ component }) => {
      const { itemSize } = config;
      const { runwayItemsOpposite, containerHeight } = defaultMountConfig;
      const items = component.items() as Item[];
      const expectedEnd = containerHeight / itemSize + runwayItemsOpposite;
      cy.get('[data-cy=item]').should('have.length', expectedEnd);
      let position = 0;
      cy.get('[data-cy=item]').each((element) => {
        expect(element.css('position')).to.be.eq('absolute');
        expect(element.attr('style')).to.contain(`translateY(${position}px)`);
        position += itemSize;
      });
      cy.get('@scrolledIndex').should('have.been.calledWith', 0);
      cy.get('@viewRange').should('have.been.calledWith', {
        start: 0,
        end: expectedEnd,
      });
      cy.get('@renderCallback').should(
        'have.been.calledWith',
        items.filter((v, i) => i < expectedEnd),
      );
    });
  });

  it('displays more items when runwayItemsOpposite are configured', () => {
    const config: VirtualScrollMountConfig<Item> = {
      itemSize: 20,
      runwayItemsOpposite: 20,
    };
    mountFixedSize(config).then(({ component }) => {
      const items = component.items() as Item[];
      const { itemSize, runwayItemsOpposite } = config;
      const { containerHeight } = defaultMountConfig;
      const expectedEnd = containerHeight / itemSize + runwayItemsOpposite;
      cy.get('[data-cy=item]').should('have.length', expectedEnd);
      let position = 0;
      cy.get('[data-cy=item]').each((element) => {
        expect(element.css('position')).to.be.eq('absolute');
        expect(element.attr('style')).to.contain(`translateY(${position}px)`);
        position += itemSize;
      });
      cy.get('@scrolledIndex').should('have.been.calledWith', 0);
      cy.get('@viewRange').should('have.been.calledWith', {
        start: 0,
        end: expectedEnd,
      });
      cy.get('@renderCallback').should(
        'have.been.calledWith',
        items.filter((v, i) => i < expectedEnd),
      );
    });
  });

  it('reacts to scroll events & runwayItems configuration', () => {
    const config: VirtualScrollMountConfig<Item> = {
      itemSize: 20,
    };
    mountFixedSize(config).then(({ fixture }) => {
      const { itemSize } = config;
      let { runwayItemsOpposite, runwayItems } = defaultMountConfig;
      const { containerHeight } = defaultMountConfig;
      const itemsOnViewport = containerHeight / itemSize;
      fixture.detectChanges();
      const viewportComponent = getViewportComponent(fixture);

      // scroll to somewhere
      viewportComponent.scrollTo(260);
      const scrolledIndex = Math.floor(260 / 20);
      let start = scrolledIndex - runwayItemsOpposite;
      let end = start + runwayItemsOpposite + itemsOnViewport + runwayItems;

      cy.get('@scrolledIndex').should('have.been.calledWith', scrolledIndex);
      cy.get('@viewRange')
        .should('have.been.calledWith', {
          start,
          end,
        })
        .then(() => {
          // react to runwayItems config changes
          runwayItems = runwayItems + 5;
          runwayItemsOpposite = runwayItemsOpposite + 5;
          fixture.componentRef.setInput('runwayItems', runwayItems);
          fixture.componentRef.setInput(
            'runwayItemsOpposite',
            runwayItemsOpposite,
          );
          fixture.detectChanges();
          start = scrolledIndex - runwayItemsOpposite;
          end = start + runwayItemsOpposite + itemsOnViewport + runwayItems;
          cy.get('@viewRange').should('have.been.calledWith', {
            start,
            end,
          });
          cy.get('[data-cy=item]').should('have.length', end - start);
        });
    });
  });

  it('reacts to containerHeight changes', () => {
    // change containerHeight and see if viewRange changes
    mountFixedSize().then(({ fixture }) => {
      const {
        itemSize,
        containerHeight: defaultContainerHeight,
        runwayItemsOpposite,
      } = defaultMountConfig;
      cy.get('[data-cy=item]')
        .should(
          'have.length',
          defaultContainerHeight / itemSize + runwayItemsOpposite,
        )
        .then(() => {
          fixture.componentRef.setInput('containerHeight', 500);
          fixture.detectChanges();
          cy.get('[data-cy=item]').should(
            'have.length',
            500 / itemSize + runwayItemsOpposite,
          );
          cy.get('@viewRange').should('have.been.calledWith', {
            start: 0,
            end: 500 / itemSize + runwayItemsOpposite,
          });
        });
    });
  });

  it('scrolls to an index', () => {
    mountFixedSize().then(({ fixture }) => {
      const { runwayItems, runwayItemsOpposite, itemSize, containerHeight } =
        defaultMountConfig;
      fixture.detectChanges();
      const viewportComponent = getViewportComponent(fixture);
      viewportComponent.scrollToIndex(340);
      cy.get('@scrolledIndex').should('have.been.calledWith', 340);
      cy.get('@viewRange').should('have.been.calledWith', {
        start: 340 - runwayItemsOpposite,
        end: 340 + containerHeight / itemSize + runwayItems,
      });
    });
  });
});

describe('visibleRange', () => {
  it('emits the visible range, excluding runway items', () => {
    mountFixedSize().then(() => {
      const { itemSize, containerHeight, runwayItemsOpposite } =
        defaultMountConfig;
      const itemsOnViewport = containerHeight / itemSize;
      cy.get('@visibleRange').should('have.been.calledWith', {
        start: 0,
        end: itemsOnViewport,
      });
      // the rendered range is wider, it includes the runway
      cy.get('@viewRange').should('have.been.calledWith', {
        start: 0,
        end: itemsOnViewport + runwayItemsOpposite,
      });
    });
  });

  it('advances visibleRange.start while scrolling with appendOnly=true', () => {
    mountFixedSize({ appendOnly: true }).then(({ fixture }) => {
      const { itemSize, containerHeight, runwayItems } = defaultMountConfig;
      fixture.detectChanges();
      const viewportComponent = getViewportComponent(fixture);
      viewportComponent.scrollTo(100 * itemSize);
      // appendOnly keeps the rendered range anchored at the very first item
      cy.get('@viewRange').should('have.been.calledWith', {
        start: 0,
        end: 100 + containerHeight / itemSize + runwayItems,
      });
      // ... while the visible range follows the viewport
      cy.get('@visibleRange').should('have.been.calledWith', {
        start: 100,
        end: 100 + containerHeight / itemSize,
      });
    });
  });

  it('visibleRange.start tracks scrolledIndexChange', () => {
    mountFixedSize().then(({ fixture }) => {
      fixture.detectChanges();
      const viewportComponent = getViewportComponent(fixture);
      [1234, 5000, 9999].forEach((scrollTop) => {
        cy.then(() => viewportComponent.scrollTo(scrollTop));
        expectVisibleRangeStartToEqualScrolledIndex();
      });
    });
  });

  it('reacts to containerHeight changes', () => {
    mountFixedSize().then(({ fixture }) => {
      const { itemSize, containerHeight } = defaultMountConfig;
      cy.get('@visibleRange')
        .should('have.been.calledWith', {
          start: 0,
          end: containerHeight / itemSize,
        })
        .then(() => {
          fixture.componentRef.setInput('containerHeight', 100);
          fixture.detectChanges();
          cy.get('@visibleRange').should('have.been.calledWith', {
            start: 0,
            end: 100 / itemSize,
          });
        });
    });
  });

  it('falls back to the rendered range for strategies not implementing it', () => {
    const scrollStrategy = new CustomScrollStrategy();
    const visibleRanges: ListRange[] = [];
    scrollStrategy.visibleRange$.subscribe((range) =>
      visibleRanges.push(range),
    );
    scrollStrategy.renderedRange$.next({ start: 10, end: 20 });
    expect(visibleRanges).to.deep.eq([{ start: 10, end: 20 }]);
  });
});

describe('data mutations', () => {
  describe('without trackBy', () => {
    it('should add item', () => {
      mountFixedSize().then(({ fixture, component }) => {
        const items = [...(component.items() as Item[])];
        const newItem = generateItems(1, 500)[0];
        items.splice(0, 0, newItem);
        fixture.componentRef.setInput('items', items);
        fixture.detectChanges();
        cy.get('[data-cy=item]')
          .first()
          .then((item) => {
            expect(item.text().trim()).to.be.eq(
              `${(component.items() as Item[]).length - 1}`,
            );
            expect(item.attr('style')).to.contain(`translateY(0px)`);
          });
      });
    });
    it('should remove item', () => {
      mountFixedSize().then(({ fixture, component }) => {
        const items = [...(component.items() as Item[])];
        items.splice(0, 1);
        fixture.componentRef.setInput('items', items);
        fixture.detectChanges();
        cy.get('[data-cy=item]')
          .first()
          .then((item) => {
            expect(item.text().trim()).to.be.eq('1');
            expect(item.attr('style')).to.contain(`translateY(0px)`);
          });
      });
    });
  });
  describe('with trackBy', () => {
    it('should throw an error', () => {
      cy.on('fail', (e) => {
        expect(e.message).contain(
          'trackBy must be typeof function or keyof T, but received {}.',
        );
      });
      mountFixedSize({ trackBy: {} as any });
    });
    it('should keep nodes on add', () => {
      mountFixedSize({ trackBy: (i, item) => item.id }).then(
        ({ fixture, component }) => {
          const items = [...(component.items() as Item[])];
          cy.get('[data-cy=item]').then((divs) => {
            const firstDiv = divs[0];
            const secondDiv = divs[1];
            const newItem = generateItems(1, 500)[0];
            items.splice(0, 0, newItem);
            fixture.componentRef.setInput('items', [...items]);
            fixture.detectChanges();
            const { itemSize, runwayItemsOpposite, containerHeight } =
              defaultMountConfig;
            const expectedEnd =
              containerHeight / itemSize + runwayItemsOpposite;
            cy.get('@renderCallback').should(
              'have.been.calledWith',
              items.filter((item, i) => i < expectedEnd),
            );
            cy.get('[data-cy=item]').then((updatedDivs) => {
              expect(updatedDivs[1]).eq(firstDiv);
              expect(updatedDivs[2]).eq(secondDiv);
            });
          });
        },
      );
    });
    it('should move dom nodes', () => {
      mountFixedSize({ trackBy: 'id' }).then(({ fixture, component }) => {
        const items = [...(component.items() as Item[])];
        cy.get('[data-cy=item]').then((divs) => {
          const firstDiv = divs[0];
          const secondDiv = divs[1];
          const first = items[0];
          items[0] = items[1];
          items[1] = first;
          fixture.componentRef.setInput('items', [...items]);
          fixture.detectChanges();
          const { itemSize, runwayItemsOpposite, containerHeight } =
            defaultMountConfig;
          const expectedEnd = containerHeight / itemSize + runwayItemsOpposite;
          cy.get('@renderCallback').should(
            'have.been.calledWith',
            items.filter((i, iIdx) => iIdx < expectedEnd),
          );
          cy.get('[data-cy=item]').then((updatedDivs) => {
            expect(updatedDivs[0]).eq(secondDiv);
            expect(updatedDivs[1]).eq(firstDiv);
          });
        });
      });
    });
  });
});

describe('custom scrollable', () => {
  it('displays and positions items', () => {
    mountFixedSize({}, FixedSizeCustomScrollElementTestComponent).then(
      ({ component }) => {
        const { itemSize, runwayItemsOpposite, containerHeight } =
          defaultMountConfig;
        const items = component.items() as Item[];
        const expectedEnd = Math.round(
          (containerHeight - 50) / itemSize + runwayItemsOpposite,
        );
        cy.get('[data-cy=item]').should('have.length', expectedEnd);
        let position = 0;
        cy.get('[data-cy=item]').each((element) => {
          expect(element.css('position')).to.be.eq('absolute');
          expect(element.attr('style')).to.contain(`translateY(${position}px)`);
          position += 50;
        });
        cy.get('@scrolledIndex').should('have.been.calledWith', 0);
        cy.get('@viewRange').should('have.been.calledWith', {
          start: 0,
          end: expectedEnd,
        });
        cy.get('@renderCallback').should(
          'have.been.calledWith',
          items.filter((v, i) => i < expectedEnd),
        );
      },
    );
  });
  it('reacts to scroll events', () => {
    mountFixedSize({}, FixedSizeCustomScrollElementTestComponent).then(
      ({ fixture }) => {
        let { runwayItemsOpposite, runwayItems } = defaultMountConfig;
        const { containerHeight, itemSize } = defaultMountConfig;
        const itemsOnViewport = containerHeight / itemSize;
        fixture.detectChanges();
        const viewportComponent = getViewportComponent(fixture);

        // scroll to somewhere
        viewportComponent.scrollTo(500);
        const scrolledIndex = Math.floor((500 - 50) / itemSize);
        let start = scrolledIndex - runwayItemsOpposite;
        let end = start + runwayItemsOpposite + itemsOnViewport + runwayItems;

        cy.get('@scrolledIndex').should('have.been.calledWith', scrolledIndex);
        cy.get('@viewRange')
          .should('have.been.calledWith', {
            start,
            end,
          })
          .then(() => {
            // react to runwayItems config changes
            runwayItems = runwayItems + 5;
            runwayItemsOpposite = runwayItemsOpposite + 5;
            fixture.componentRef.setInput('runwayItems', runwayItems);
            fixture.componentRef.setInput(
              'runwayItemsOpposite',
              runwayItemsOpposite,
            );
            fixture.detectChanges();
            start = scrolledIndex - runwayItemsOpposite;
            end = start + runwayItemsOpposite + itemsOnViewport + runwayItems;
            cy.get('@viewRange').should('have.been.calledWith', {
              start,
              end,
            });
            cy.get('[data-cy=item]').should('have.length', end - start);
          });
      },
    );
  });
  it('scrolls to an index', () => {
    mountFixedSize({}, FixedSizeCustomScrollElementTestComponent).then(
      ({ fixture }) => {
        const { runwayItems, runwayItemsOpposite, itemSize, containerHeight } =
          defaultMountConfig;
        fixture.detectChanges();
        const viewportComponent = getViewportComponent(fixture);
        viewportComponent.scrollToIndex(340);
        cy.get('@scrolledIndex').should('have.been.calledWith', 340);
        cy.get('@viewRange').should('have.been.calledWith', {
          start: 340 - runwayItemsOpposite,
          end: 340 + containerHeight / itemSize + runwayItems,
        });
      },
    );
  });
});

describe('window scrolling', () => {
  it('displays and positions items', () => {
    let containerHeight = 0;
    cy.window().then((w) => (containerHeight = w.innerHeight));
    mountFixedSize({}, FixedSizeWindowScrollTestComponent).then(
      ({ component }) => {
        const { itemSize, runwayItemsOpposite } = defaultMountConfig;
        const items = component.items() as Item[];
        const expectedEnd = Math.round(
          (containerHeight - 50) / itemSize + runwayItemsOpposite,
        );
        cy.get('[data-cy=item]').should('have.length', expectedEnd);
        let position = 0;
        cy.get('[data-cy=item]').each((element) => {
          expect(element.css('position')).to.be.eq('absolute');
          expect(element.attr('style')).to.contain(`translateY(${position}px)`);
          position += 50;
        });
        cy.get('@scrolledIndex').should('have.been.calledWith', 0);
        cy.get('@viewRange').should('have.been.calledWith', {
          start: 0,
          end: expectedEnd,
        });
        cy.get('@renderCallback').should(
          'have.been.calledWith',
          items.filter((v, i) => i < expectedEnd),
        );
      },
    );
  });
  it('reacts to scroll events', () => {
    let containerHeight = 0;
    cy.window().then((w) => (containerHeight = w.innerHeight));
    mountFixedSize({}, FixedSizeWindowScrollTestComponent).then(
      ({ fixture }) => {
        let { runwayItemsOpposite, runwayItems } = defaultMountConfig;
        const { itemSize } = defaultMountConfig;
        const itemsOnViewport = containerHeight / itemSize;
        fixture.detectChanges();
        const viewportComponent = getViewportComponent(fixture);

        // scroll to somewhere
        viewportComponent.scrollTo(500);
        const scrolledIndex = Math.floor((500 - 50) / itemSize);
        let start = scrolledIndex - runwayItemsOpposite;
        let end = start + runwayItemsOpposite + itemsOnViewport + runwayItems;

        cy.get('@scrolledIndex').should('have.been.calledWith', scrolledIndex);
        cy.get('@viewRange')
          .should('have.been.calledWith', {
            start,
            end,
          })
          .then(() => {
            // react to runwayItems config changes
            runwayItems = runwayItems + 5;
            runwayItemsOpposite = runwayItemsOpposite + 5;
            fixture.componentRef.setInput('runwayItems', runwayItems);
            fixture.componentRef.setInput(
              'runwayItemsOpposite',
              runwayItemsOpposite,
            );
            fixture.detectChanges();
            start = scrolledIndex - runwayItemsOpposite;
            end = start + runwayItemsOpposite + itemsOnViewport + runwayItems;
            cy.get('@viewRange').should('have.been.calledWith', {
              start,
              end,
            });
            cy.get('[data-cy=item]').should('have.length', end - start);
          });
      },
    );
  });
  it('scrolls to an index', () => {
    let containerHeight = 0;
    cy.window().then((w) => (containerHeight = w.innerHeight));
    mountFixedSize({}, FixedSizeWindowScrollTestComponent).then(
      ({ fixture }) => {
        const { runwayItems, runwayItemsOpposite, itemSize } =
          defaultMountConfig;
        fixture.detectChanges();
        const viewportComponent = getViewportComponent(fixture);
        viewportComponent.scrollToIndex(340);
        cy.get('@scrolledIndex').should('have.been.calledWith', 340);
        cy.get('@viewRange').should('have.been.calledWith', {
          start: 340 - runwayItemsOpposite,
          end: 340 + containerHeight / itemSize + runwayItems,
        });
      },
    );
  });
});

describe('data source', () => {
  class TestDataSource implements RxVirtualForDataSource<Item> {
    readonly ranges: ListRange[] = [];
    connected = 0;
    disconnected = 0;
    private subscription?: Subscription;
    constructor(private readonly items: Item[]) {}
    connect(viewer: RxVirtualForCollectionViewer): Observable<Item[]> {
      this.connected++;
      this.subscription = viewer.viewChange.subscribe((range) =>
        this.ranges.push(range),
      );
      return new BehaviorSubject(this.items);
    }
    disconnect(): void {
      this.disconnected++;
      this.subscription?.unsubscribe();
    }
  }

  class TestCdkDataSource extends CdkDataSource<Item> {
    connected = 0;
    disconnected = 0;
    constructor(private readonly items: Item[]) {
      super();
    }
    connect(viewer: CdkCollectionViewer): Observable<readonly Item[]> {
      this.connected++;
      return new BehaviorSubject<readonly Item[]>(this.items);
    }
    disconnect(): void {
      this.disconnected++;
    }
  }

  const visibleItems = defaultMountConfig.containerHeight / DEFAULT_ITEM_SIZE;

  it('renders the data of a data source and reports the rendered range', () => {
    const dataSource = new TestDataSource(generateItems(defaultItemLength));
    mountFixedSize({ items: dataSource as never }).then(() => {
      cy.get('[data-cy=item]').should('have.length.at.least', visibleItems);
      cy.wrap(dataSource).its('connected').should('eq', 1);
      cy.wrap(dataSource.ranges).should('have.length.greaterThan', 0);
      cy.get('@viewRange').should((spy: any) => {
        expect(dataSource.ranges.at(-1)).to.deep.eq(spy.lastCall.args[0]);
      });
    });
  });

  it('accepts a DataSource of @angular/cdk/collections', () => {
    const dataSource = new TestCdkDataSource(generateItems(defaultItemLength));
    mountFixedSize({ items: dataSource as never }).then(() => {
      cy.get('[data-cy=item]').should('have.length.at.least', visibleItems);
      cy.wrap(dataSource).its('connected').should('eq', 1);
    });
  });

  it('disconnects when it is replaced by another data source', () => {
    const first = new TestDataSource(generateItems(defaultItemLength));
    const second = new TestDataSource(generateItems(10, 1000));
    mountFixedSize({ items: first as never }).then(({ fixture }) => {
      cy.get('[data-cy=item]').should('have.length.at.least', visibleItems);
      cy.then(() => {
        fixture.componentRef.setInput('items', second);
        fixture.detectChanges();
      });
      cy.get('[data-cy=item]').first().should('contain.text', '1000');
      cy.wrap(first).its('disconnected').should('eq', 1);
      cy.wrap(second).its('connected').should('eq', 1);
    });
  });

  it('disconnects when it is replaced by a plain array', () => {
    const dataSource = new TestDataSource(generateItems(defaultItemLength));
    mountFixedSize({ items: dataSource as never }).then(({ fixture }) => {
      cy.get('[data-cy=item]').should('have.length.at.least', visibleItems);
      cy.then(() => {
        fixture.componentRef.setInput('items', generateItems(3, 2000));
        fixture.detectChanges();
      });
      cy.get('[data-cy=item]').should('have.length', 3);
      cy.wrap(dataSource).its('disconnected').should('eq', 1);
    });
  });

  it('disconnects when the directive is destroyed', () => {
    const dataSource = new TestDataSource(generateItems(defaultItemLength));
    mountFixedSize({ items: dataSource as never }).then(({ fixture }) => {
      cy.get('[data-cy=item]').should('have.length.at.least', visibleItems);
      cy.then(() => fixture.destroy());
      cy.wrap(dataSource).its('disconnected').should('eq', 1);
    });
  });

  it('treats a connectable observable as an observable', () => {
    const items = generateItems(defaultItemLength);
    const items$ = connectable(new BehaviorSubject(items), {
      connector: () => new ReplaySubject<Item[]>(1),
    });
    const connection = items$.connect();
    mountFixedSize({ items: items$ }).then(({ fixture }) => {
      cy.get('[data-cy=item]').should('have.length.at.least', visibleItems);
      cy.then(() => {
        fixture.componentRef.setInput('items', generateItems(3, 2000));
        fixture.detectChanges();
      });
      cy.get('[data-cy=item]')
        .should('have.length', 3)
        .then(() => connection.unsubscribe());
    });
  });
});

describe('superseded render', () => {
  it('reports a render that got superseded after it applied its changes', () => {
    mountFixedSize().then(({ fixture }) => {
      const viewRepeater = getViewportComponent(fixture).viewRepeater;
      let pending = 0;
      let triggered = false;
      viewRepeater.renderingStart$.subscribe((batch) => (pending = batch.size));
      viewRepeater.viewRendered$.subscribe(() => {
        pending--;
        if (pending === 0 && !triggered) {
          triggered = true;
          // the range flaps away and back while the render pass applied all
          // of its changes, but did not report back yet
          const strategy = (getViewportComponent(fixture) as any)
            .scrollStrategy;
          const range = { ...strategy._renderedRange };
          strategy._renderedRange$.next({
            start: range.start + 1,
            end: range.end + 1,
          });
          strategy._renderedRange$.next(range);
        }
      });
      fixture.detectChanges();
      cy.wrap(null).should(() => expect(triggered).to.eq(true));
      cy.get('@renderCallback').should('have.been.called');
    });
  });
});

describe('keepScrolledIndexOnPrepend', () => {
  const itemSize = 50;

  /**
   * The anchor is the item under the top edge of the viewport. Prepending must
   * leave it visually where it is, which means the scroll position has to move
   * by exactly the height the inserted items introduced - including the part of
   * the anchor that is scrolled out of view (see #1857).
   */
  it('keeps the scroll position stable when prepending', () => {
    mountFixedSize({
      itemSize,
      trackBy: 'id',
      keepScrolledIndexOnPrepend: true,
    }).then(({ fixture }) => {
      fixture.detectChanges();
      const viewport = getViewportComponent(fixture);
      // deliberately *not* aligned to an item boundary - 10 items + 25px
      const scrollTop = 10 * itemSize + 25;
      viewport.scrollTo(scrollTop);
      cy.get('@scrolledIndex')
        .should('have.been.calledWith', 10)
        .then(() => {
          expect(viewport.getScrollTop()).to.eq(scrollTop);
          const prepended = generateItems(5, 10000);
          fixture.componentRef.setInput('items', [
            ...prepended,
            ...(fixture.componentInstance.items() as Item[]),
          ]);
          fixture.detectChanges();
          cy.wrap(null).should(() => {
            expect(viewport.getScrollTop()).to.eq(
              scrollTop + prepended.length * itemSize,
            );
          });
        });
    });
  });

  it('does not move the scroll position when disabled', () => {
    mountFixedSize({
      itemSize,
      trackBy: 'id',
      keepScrolledIndexOnPrepend: false,
    }).then(({ fixture }) => {
      fixture.detectChanges();
      const viewport = getViewportComponent(fixture);
      const scrollTop = 10 * itemSize + 25;
      viewport.scrollTo(scrollTop);
      cy.get('@scrolledIndex')
        .should('have.been.calledWith', 10)
        .then(() => {
          fixture.componentRef.setInput('items', [
            ...generateItems(5, 10000),
            ...(fixture.componentInstance.items() as Item[]),
          ]);
          fixture.detectChanges();
          cy.wrap(null).should(() => {
            expect(viewport.getScrollTop()).to.eq(scrollTop);
          });
        });
    });
  });

  it('keeps the anchor item under the viewport top', () => {
    mountFixedSize({
      itemSize,
      trackBy: 'id',
      keepScrolledIndexOnPrepend: true,
    }).then(({ fixture }) => {
      fixture.detectChanges();
      const viewport = getViewportComponent(fixture);
      const scrollTop = 10 * itemSize + 25;
      viewport.scrollTo(scrollTop);
      cy.get('@scrolledIndex')
        .should('have.been.calledWith', 10)
        .then(() => {
          // item 10 is the anchor, 25px of it are scrolled past
          const prepended = generateItems(3, 10000);
          fixture.componentRef.setInput('items', [
            ...prepended,
            ...(fixture.componentInstance.items() as Item[]),
          ]);
          fixture.detectChanges();
          cy.wrap(null).should(() => {
            const anchor = fixture.debugElement.queryAll(
              By.css('[data-cy=item]'),
            )[0];
            expect(anchor).to.not.eq(undefined);
            // the anchor moved down by the inserted height, and the scroll
            // position followed it - so the offset into it is unchanged
            expect(
              viewport.getScrollTop() - (10 + prepended.length) * itemSize,
            ).to.eq(25);
          });
        });
    });
  });

  it('compensates repeated prepends without accumulating drift', () => {
    mountFixedSize({
      itemSize,
      trackBy: 'id',
      keepScrolledIndexOnPrepend: true,
    }).then(({ fixture }) => {
      fixture.detectChanges();
      const viewport = getViewportComponent(fixture);
      const scrollTop = 20 * itemSize + 17;
      viewport.scrollTo(scrollTop);
      cy.get('@scrolledIndex')
        .should('have.been.calledWith', 20)
        .then(() => {
          let expected = scrollTop;
          let nextId = 10000;
          const prependOnce = (amount: number) => {
            const prepended = generateItems(amount, nextId);
            nextId += amount;
            expected += amount * itemSize;
            fixture.componentRef.setInput('items', [
              ...prepended,
              ...(fixture.componentInstance.items() as Item[]),
            ]);
            fixture.detectChanges();
            cy.wrap(null).should(() => {
              expect(viewport.getScrollTop()).to.eq(expected);
            });
          };
          prependOnce(4);
          prependOnce(7);
          prependOnce(2);
        });
    });
  });
  /**
   * When a prepend shifts the range by exactly the number of inserted items, the
   * rendered slice is *identical* - the differ reports no changes at all. Every
   * view still maps to a new index though, so they have to be re-positioned.
   * Regression guard for the "range moved, slice unchanged" path in rxVirtualFor.
   */
  it('repositions views when the range shifts but the slice is unchanged', () => {
    const size = 50;
    const runwayItems = 5;
    mountFixedSize({
      itemSize: size,
      runwayItems,
      runwayItemsOpposite: 2,
      trackBy: 'id',
      keepScrolledIndexOnPrepend: true,
    }).then(({ fixture }) => {
      fixture.detectChanges();
      const viewport = getViewportComponent(fixture);
      // approach the target scrolling upwards, so the 'up' runway applies both
      // before and after the prepend and the range shifts by exactly N
      viewport.scrollTo(40 * size);
      cy.get('@scrolledIndex')
        .should('have.been.calledWith', 40)
        .then(() => {
          // second scroll has to wait for the first, otherwise both run
          // synchronously and the strategy only ever sees the last position
          viewport.scrollTo(20 * size);
          cy.get('@scrolledIndex')
            .should('have.been.calledWith', 20)
            .then(() => {
              const startBefore = 20 - runwayItems;
              const firstBefore = fixture.debugElement.queryAll(
                By.css('[data-cy=item]'),
              )[0].nativeElement as HTMLElement;
              expect(firstBefore.style.transform).to.eq(
                `translateY(${startBefore * size}px)`,
              );
              const prepended = generateItems(4, 10000);
              fixture.componentRef.setInput('items', [
                ...prepended,
                ...(fixture.componentInstance.items() as Item[]),
              ]);
              fixture.detectChanges();
              cy.wrap(null).should(() => {
                const startAfter = startBefore + prepended.length;
                const firstAfter = fixture.debugElement.queryAll(
                  By.css('[data-cy=item]'),
                )[0].nativeElement as HTMLElement;
                expect(firstAfter.style.transform).to.eq(
                  `translateY(${startAfter * size}px)`,
                );
              });
            });
        });
    });
  });
  /**
   * A transient row - e.g. a "loading older messages" item that is inserted while
   * the request is in flight and replaced by the batch when it resolves - is both
   * an insert and a remove ahead of the anchor. The compensation has to net the
   * two out, otherwise the list drifts by the height of that row.
   */
  it('keeps the content in place when the batch lands below the loading row', () => {
    // a reverse infinite scroller parked at the very top: the loading row is
    // the top most item. The batch gets inserted below it, the loading row is
    // removed afterwards. The rows the user is looking at must not move,
    // otherwise the viewport stays at the top and loads forever.
    const size = DEFAULT_ITEM_SIZE;
    const loader = { ...generateItems(1, 99999)[0], id: 99999 };
    const items = generateItems(30);
    const batch = generateItems(4, 10000);
    mountFixedSize({
      trackBy: 'id',
      keepScrolledIndexOnPrepend: true,
      showItemDescription: false,
      items: [loader, ...items],
    }).then(({ fixture }) => {
      fixture.detectChanges();
      const viewport = getViewportComponent(fixture);
      expectItemOffset(items[0].id, size);
      cy.then(() => {
        fixture.componentRef.setInput('items', [loader, ...batch, ...items]);
        fixture.detectChanges();
      });
      cy.wrap(null).should(() => {
        expect(viewport.getScrollTop()).to.eq(4 * size);
      });
      expectItemOffset(items[0].id, size);
      cy.then(() => {
        fixture.componentRef.setInput('items', [...batch, ...items]);
        fixture.detectChanges();
      });
      cy.wrap(null).should(() => {
        expect(viewport.getScrollTop()).to.eq(3 * size);
      });
      expectItemOffset(items[0].id, size);
    });
  });
  it('keeps the content stable when the anchor sits on the transient row', () => {
    // the user parks the viewport at the very top while the loading row is
    // visible - the anchor is the loading row itself. When the batch replaces
    // it, the nearest surviving row below has to stay in place, otherwise the
    // viewport pins to the top and (in an infinite scroller) loads forever.
    const size = 50;
    const loader = { ...generateItems(1, 99999)[0], id: 99999 };
    const items = generateItems(30);
    mountFixedSize({
      itemSize: size,
      trackBy: 'id',
      keepScrolledIndexOnPrepend: true,
      items: [loader, ...items],
    }).then(({ fixture }) => {
      fixture.detectChanges();
      const viewport = getViewportComponent(fixture);
      cy.get('@scrolledIndex')
        .should('have.been.calledWith', 0)
        .then(() => {
          const batch = generateItems(4, 10000);
          fixture.componentRef.setInput('items', [...batch, ...items]);
          fixture.detectChanges();
          cy.wrap(null).should(() => {
            // the first surviving row moved from y=size to y=4*size, so the
            // scroll position has to move down by 3*size to keep it in place
            expect(viewport.getScrollTop()).to.eq(3 * size);
          });
        });
    });
  });
  it('compensates a transient row that is replaced by the batch', () => {
    const size = 50;
    const loader = { ...generateItems(1, 99999)[0], id: 99999 };
    mountFixedSize({
      itemSize: size,
      trackBy: 'id',
      keepScrolledIndexOnPrepend: true,
    }).then(({ fixture }) => {
      fixture.detectChanges();
      const viewport = getViewportComponent(fixture);
      const scrollTop = 10 * size + 25;
      const original = fixture.componentInstance.items() as Item[];
      viewport.scrollTo(scrollTop);
      cy.get('@scrolledIndex')
        .should('have.been.calledWith', 10)
        .then(() => {
          // 1. the loading row appears ahead of the anchor
          fixture.componentRef.setInput('items', [loader, ...original]);
          fixture.detectChanges();
          cy.wrap(null)
            .should(() => {
              expect(viewport.getScrollTop()).to.eq(scrollTop + size);
            })
            .then(() => {
              // 2. it is replaced by the 4 messages that just arrived
              const batch = generateItems(4, 10000);
              fixture.componentRef.setInput('items', [...batch, ...original]);
              fixture.detectChanges();
              cy.wrap(null).should(() => {
                // net effect over the whole cycle is +4 rows, the loader was
                // transient and must not leave a trace
                expect(viewport.getScrollTop()).to.eq(scrollTop + 4 * size);
              });
            });
        });
    });
  });
});

describeSourceError((config) => mountFixedSize(config));
