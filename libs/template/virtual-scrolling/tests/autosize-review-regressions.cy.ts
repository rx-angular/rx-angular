import { Component, input, NgIterable, output, Type } from '@angular/core';
import { By } from '@angular/platform-browser';
import { RxStrategyNames } from '@rx-angular/cdk/render-strategies';
import { createOutputSpy, mount } from 'cypress/angular';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import {
  AutoSizeVirtualScrollStrategy,
  ListRange,
  RxVirtualFor,
  RxVirtualScrollElementDirective,
  RxVirtualScrollViewportComponent,
} from '../src';
import { DEFAULT_ITEM_SIZE } from '../src/lib/virtual-scroll.config';
import {
  generateItems,
  getDefaultMountConfig,
  getViewportComponent,
  Item,
  VirtualScrollMountConfig,
  waitUntilStable,
} from './fixtures';

interface ReviewMountConfig extends VirtualScrollMountConfig<Item> {
  dynamicSize?: (item: Item) => number;
  tombstoneSize?: number;
  withResizeObserver?: boolean;
  initialScrollIndex?: number;
}

const imports = [
  RxVirtualScrollViewportComponent,
  RxVirtualFor,
  AutoSizeVirtualScrollStrategy,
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
    [tombstoneSize]="tombstoneSize()"
    [keepScrolledIndexOnPrepend]="keepScrolledIndexOnPrepend()"
    [withResizeObserver]="withResizeObserver()"
    [initialScrollIndex]="initialScrollIndex()"
    autosize
  >
    <div
      [style.height.px]="dynamicSize()(item)"
      *rxVirtualFor="
        let item of items();
        renderCallback: renderCallback();
        templateCacheSize: viewCache();
        strategy: strategy();
        trackBy: trackBy()
      "
      [attr.data-cy]="'item'"
      [attr.data-id]="item.id"
    >
      {{ item.id }}
    </div>
  </rx-virtual-scroll-viewport>`,
  imports,
})
class ReviewAutoSizeTestComponent {
  containerHeight = input.required<number>();
  runwayItems = input.required<number>();
  runwayItemsOpposite = input.required<number>();
  viewCache = input.required<number>();
  trackBy = input<keyof Item | ((idx: number, i: Item) => unknown)>();
  dynamicSize = input.required<(item: Item) => number>();
  tombstoneSize = input.required<number>();
  keepScrolledIndexOnPrepend = input(false);
  withResizeObserver = input(true);
  initialScrollIndex = input(0);
  strategy = input.required<
    RxStrategyNames<string> | Observable<RxStrategyNames<string>>
  >();
  items = input.required<
    Observable<NgIterable<Item>> | NgIterable<Item> | null | undefined
  >();
  renderCallback = input.required<Subject<Item[]>>();
  appendOnly = input(false);
  viewRange = output<ListRange>();
  visibleRange = output<ListRange>();
  scrolledIndex = output<number>();
}

@Component({
  template: `<div
    rxVirtualScrollElement
    data-cy="scroll-el"
    [style.height.px]="containerHeight()"
    style="width: 300px; overflow: auto;"
  >
    <div style="height: 50px;">Before</div>
    <rx-virtual-scroll-viewport
      (scrolledIndexChange)="scrolledIndex.emit($event)"
      (viewRange)="viewRange.emit($event)"
      (visibleRange)="visibleRange.emit($event)"
      data-cy="viewport"
      [runwayItems]="runwayItems()"
      [runwayItemsOpposite]="runwayItemsOpposite()"
      [tombstoneSize]="tombstoneSize()"
      [keepScrolledIndexOnPrepend]="keepScrolledIndexOnPrepend()"
      [withResizeObserver]="withResizeObserver()"
      autosize
    >
      <div
        [style.height.px]="dynamicSize()(item)"
        *rxVirtualFor="
          let item of items();
          renderCallback: renderCallback();
          templateCacheSize: viewCache();
          strategy: strategy();
          trackBy: trackBy()
        "
        [attr.data-cy]="'item'"
        [attr.data-id]="item.id"
      >
        {{ item.id }}
      </div>
    </rx-virtual-scroll-viewport>
    <div style="height: 50px;">After</div>
  </div>`,
  imports,
})
class ReviewCustomScrollElementTestComponent extends ReviewAutoSizeTestComponent {}

function mountReview(
  config?: ReviewMountConfig,
  type: Type<ReviewAutoSizeTestComponent> = ReviewAutoSizeTestComponent,
) {
  const {
    runwayItems,
    runwayItemsOpposite,
    viewCache,
    items,
    trackBy,
    strategy,
    containerHeight,
    tombstoneSize,
    dynamicSize,
    appendOnly,
    keepScrolledIndexOnPrepend,
    withResizeObserver,
    initialScrollIndex,
  } = {
    dynamicSize: () => 50,
    tombstoneSize: DEFAULT_ITEM_SIZE,
    withResizeObserver: true,
    initialScrollIndex: 0,
    ...getDefaultMountConfig(),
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
      dynamicSize,
      tombstoneSize,
      keepScrolledIndexOnPrepend,
      withResizeObserver,
      initialScrollIndex,
      strategy,
      items,
      renderCallback: renderCallback$,
      appendOnly,
      viewRange: createOutputSpy<ListRange>('viewRange'),
      visibleRange: createOutputSpy<ListRange>('visibleRange'),
      scrolledIndex: createOutputSpy<number>('scrolledIndex'),
    },
  });
}

function extractTranslateY(str: string | null | undefined): number {
  const m = (str ?? '').match(/translateY\(([-0-9.]+)px\)/);
  return m ? parseFloat(m[1]) : NaN;
}

function extractSentinelY(el: HTMLElement): number {
  const m = (el.style.transform ?? '').match(
    /translate\(0px,\s*([-0-9.]+)px\)/,
  );
  return m ? parseFloat(m[1]) : NaN;
}

describe('PR 1973 review — edge cases & regression hunting', () => {
  describe('Bug candidate: scrollToIndex near end on unmeasured items larger than tombstoneSize', () => {
    it('scrollToIndex(lastIndex) actually brings the last item into view when items are taller than tombstoneSize', () => {
      mountReview({
        items: generateItems(100),
        containerHeight: 300,
        tombstoneSize: 50,
        dynamicSize: () => 100,
        strategy: 'normal',
      }).then(({ fixture }) => {
        fixture.detectChanges();
        const viewport = getViewportComponent(fixture);
        viewport.scrollToIndex(99);
        waitUntilStable(() => [
          viewport.getScrollTop(),
          Cypress.$('[data-cy=item]')
            .toArray()
            .map((e) => [e.dataset['id'], e.style.transform]),
        ]).then(() => {
          const runway = Cypress.$('.rx-virtual-scroll__runway')[0];
          const runwayRect = runway.getBoundingClientRect();
          const lastEl = runway.querySelector('[data-id="99"]') as HTMLElement;
          expect(lastEl, 'item 99 is rendered').to.be.instanceOf(HTMLElement);
          const lastRect = lastEl.getBoundingClientRect();
          expect(
            lastRect.bottom,
            'item 99 bottom is visible inside viewport',
          ).to.be.at.most(runwayRect.bottom + 2);
          expect(
            lastRect.top,
            'item 99 top is visible inside viewport',
          ).to.be.at.least(runwayRect.top - 2);
        });
      });
    });

    it('scrollToIndex(97) puts item 97 at the top of viewport when items are taller than tombstoneSize (even though tombstone estimate was clamped)', () => {
      // 100 items, ~5 measured at 100px + 95 at 50px = 5250, maxScroll = 4950.
      // Item 97 tombstone pos = 5*100 + 92*50 = 5100 > 4950 (clamped!),
      // yet once measured, items 97..99 = 300px = containerHeight, so item 97
      // CAN and SHOULD be aligned at the top of the viewport.
      mountReview({
        items: generateItems(100),
        containerHeight: 300,
        tombstoneSize: 50,
        dynamicSize: () => 100,
        strategy: 'normal',
      }).then(({ fixture }) => {
        fixture.detectChanges();
        const viewport = getViewportComponent(fixture);
        // Wait for initial render to settle before calling scrollToIndex
        cy.get('[data-cy=item]').should('have.length.greaterThan', 0);
        waitUntilStable(() => [
          viewport.getScrollTop(),
          Cypress.$('[data-cy=item]')
            .toArray()
            .map((e) => [e.dataset['id'], e.style.transform]),
        ]).then(() => {
          // 100 items, ~5 measured at 100px + 95 at 50px = 5250, maxScroll = 4950
          // Item 97 tombstone pos = 5*100 + 92*50 = 5100 > 4950 (clamped!),
          // yet once measured, items 97..99 = 300px = containerHeight, so item 97
          // SHOULD be at the very top of the viewport!
          viewport.scrollToIndex(97);
          waitUntilStable(() => [
            viewport.getScrollTop(),
            Cypress.$('[data-cy=item]')
              .toArray()
              .map((e) => [e.dataset['id'], e.style.transform]),
          ]).then(() => {
            const runway = Cypress.$('.rx-virtual-scroll__runway')[0];
            const runwayRect = runway.getBoundingClientRect();
            const el97 = runway.querySelector('[data-id="97"]') as HTMLElement;
            expect(el97, 'item 97 is rendered').to.be.instanceOf(HTMLElement);
            expect(
              Math.round(el97.getBoundingClientRect().top - runwayRect.top),
              'item 97 aligned at top of viewport',
            ).to.eq(0);
            cy.get('@scrolledIndex').its('lastCall.args.0').should('eq', 97);
          });
        });
      });
    });

    it('initialScrollIndex=99 brings the last item into view when items are taller than tombstoneSize', () => {
      mountReview({
        items: generateItems(100),
        containerHeight: 300,
        tombstoneSize: 50,
        dynamicSize: () => 100,
        initialScrollIndex: 99,
        strategy: 'normal',
      }).then(({ fixture }) => {
        fixture.detectChanges();
        const viewport = getViewportComponent(fixture);
        cy.get('[data-id="99"]').should('exist');
        waitUntilStable(() => [
          viewport.getScrollTop(),
          Cypress.$('[data-cy=item]')
            .toArray()
            .map((e) => [e.dataset['id'], e.style.transform]),
        ]).then(() => {
          const runway = Cypress.$('.rx-virtual-scroll__runway')[0];
          const runwayRect = runway.getBoundingClientRect();
          const lastEl = runway.querySelector('[data-id="99"]') as HTMLElement;
          const lastRect = lastEl.getBoundingClientRect();
          expect(
            lastRect.bottom,
            'item 99 bottom is visible inside viewport',
          ).to.be.at.most(runwayRect.bottom + 2);
          expect(
            lastRect.top,
            'item 99 top is visible inside viewport',
          ).to.be.at.least(runwayRect.top - 2);
        });
      });
    });
  });

  describe('Bug candidate: zero-sum ResizeObserver batch (pendingContentSizeDiff === 0)', () => {
    it('updates visibleRange and renderedRange when individual item sizes change with net diff 0', () => {
      // Initial direction is 'up', so bottom runway uses runwayItemsOpposite=2!
      // containerHeight=200, tombstoneSize=50, runwayItems=2, runwayItemsOpposite=2
      // Initial tombstone range: start=0, end=6 (items 0..3 visible, 4..5 runway)
      // Measured in one RO batch: items 0..3 are 25px (-100 total), items 4..5 are 100px (+100 total)
      // Net diff = 0!
      // Actual layout: 0..25, 25..50, 50..75, 75..100, 100..200 (item 4 IS visible!)
      // Expected visibleRange = { start: 0, end: 5 }, renderedRange = { start: 0, end: 7 }
      mountReview({
        items: generateItems(50),
        containerHeight: 200,
        tombstoneSize: 50,
        runwayItems: 2,
        runwayItemsOpposite: 2,
        dynamicSize: (item) => (item.id < 4 ? 25 : item.id < 6 ? 100 : 50),
        strategy: 'normal',
      }).then(() => {
        cy.get('[data-cy=item]').should('have.length.greaterThan', 0);
        cy.get('@visibleRange')
          .its('lastCall.args.0')
          .should('deep.equal', { start: 0, end: 5 });
        cy.get('@viewRange')
          .its('lastCall.args.0')
          .should('deep.equal', { start: 0, end: 7 });
      });
    });

    it('updates visibleRange and renderedRange on dynamic zero-sum resize after initial render', () => {
      // All items start at 50px: visibleRange={0,4}, renderedRange={0,6} (runwayItemsOpposite=2)
      // Then dynamically in one frame: items 0..3 shrink to 25px (-100), items 4..5 grow to 100px (+100)
      // Net diff = 0! Item 4 is now at 100..200px (visible!), so visibleRange must become {0,5}
      // and renderedRange must become {0,7}.
      mountReview({
        items: generateItems(50),
        containerHeight: 200,
        tombstoneSize: 50,
        runwayItems: 2,
        runwayItemsOpposite: 2,
        dynamicSize: () => 50,
        strategy: 'normal',
      }).then(({ fixture }) => {
        fixture.detectChanges();
        cy.get('[data-cy=item]').should('have.length', 6);
        cy.get('@visibleRange')
          .its('lastCall.args.0')
          .should('deep.equal', { start: 0, end: 4 })
          .then(() => {
            for (let i = 0; i < 4; i++) {
              Cypress.$(`[data-id="${i}"]`)[0].style.height = '25px';
            }
            for (let i = 4; i < 6; i++) {
              Cypress.$(`[data-id="${i}"]`)[0].style.height = '100px';
            }
            cy.get('@visibleRange')
              .its('lastCall.args.0')
              .should('deep.equal', { start: 0, end: 5 });
            cy.get('@viewRange')
              .its('lastCall.args.0')
              .should('deep.equal', { start: 0, end: 7 });
          });
      });
    });

    it('updates scrolledIndex & visibleRange.start when anchor item shrinks below offset while next item grows by the same amount', () => {
      mountReview({
        items: generateItems(50),
        containerHeight: 200,
        tombstoneSize: 60,
        dynamicSize: () => 60,
        strategy: 'normal',
      }).then(({ fixture }) => {
        fixture.detectChanges();
        const viewport = getViewportComponent(fixture);
        // Scroll 40px into item 0 (anchor = { index: 0, offset: 40 })
        viewport.scrollTo(40);
        waitUntilStable(() => viewport.getScrollTop()).then(() => {
          cy.get('@scrolledIndex').its('lastCall.args.0').should('eq', 0);
          // Simultaneously shrink item 0 by -40 (60->20) and grow item 1 by +40 (60->100)
          // Net contentSize diff = 0!
          // Now item 0 is at 0..20 (above scrollTop=40) and item 1 is at 20..120 (topmost visible!)
          const el0 = Cypress.$('[data-id="0"]')[0];
          const el1 = Cypress.$('[data-id="1"]')[0];
          el0.style.height = '20px';
          el1.style.height = '100px';
          cy.get('@scrolledIndex').its('lastCall.args.0').should('eq', 1);
          cy.get('@visibleRange').its('lastCall.args.0.start').should('eq', 1);
        });
      });
    });
  });

  describe('Bug candidate: dynamic tombstoneSize change', () => {
    it('updates contentSize / sentinel height when tombstoneSize input changes with Observable items', () => {
      const items$ = new BehaviorSubject(generateItems(100));
      mountReview({
        items: items$,
        containerHeight: 200,
        tombstoneSize: 50,
        runwayItems: 5,
        runwayItemsOpposite: 2,
        dynamicSize: () => 50,
        strategy: 'normal',
      }).then(({ fixture }) => {
        fixture.detectChanges();
        const sentinel = fixture.debugElement.query(
          By.css('.rx-virtual-scroll__sentinel'),
        ).nativeElement as HTMLElement;
        cy.get('[data-cy=item]').should('have.length', 6);
        waitUntilStable(() => [
          Cypress.$('[data-cy=item]').length,
          extractSentinelY(sentinel),
        ]).then(() => {
          const renderedCount = Cypress.$('[data-cy=item]').length;
          expect(renderedCount).to.eq(6);
          expect(extractSentinelY(sentinel)).to.eq(100 * 50 - 1);
          fixture.componentRef.setInput('tombstoneSize', 100);
          fixture.detectChanges();
          const expectedHeight =
            renderedCount * 50 + (100 - renderedCount) * 100;
          cy.wrap(null).should(() => {
            expect(extractSentinelY(sentinel)).to.eq(expectedHeight - 1);
          });
        });
      });
    });
  });

  describe('Bug candidate: keptItem stays latched after prepend and jumps when expanding a visible item', () => {
    it('expanding the topmost visible item after a prepend does not scroll the viewport down', () => {
      mountReview({
        items: generateItems(50),
        containerHeight: 200,
        tombstoneSize: 50,
        dynamicSize: () => 50,
        trackBy: 'id',
        keepScrolledIndexOnPrepend: true,
        strategy: 'normal',
      }).then(({ fixture }) => {
        fixture.detectChanges();
        const viewport = getViewportComponent(fixture);
        viewport.scrollTo(100); // item 2 at top of viewport
        waitUntilStable(() => viewport.getScrollTop()).then(() => {
          expect(viewport.getScrollTop()).to.eq(100);
          // Prepend 5 items
          const current = fixture.componentInstance.items() as Item[];
          fixture.componentRef.setInput('items', [
            ...generateItems(5, 10000),
            ...current,
          ]);
          fixture.detectChanges();
          cy.wrap(null).should(() => {
            expect(viewport.getScrollTop()).to.eq(350);
          });
          waitUntilStable(() => viewport.getScrollTop()).then(() => {
            // Do NOT scroll. Now expand item 2 (topmost visible) from 50px to 150px.
            const el2 = Cypress.$('[data-id="2"]')[0];
            expect(el2, 'item 2 rendered').to.be.instanceOf(HTMLElement);
            el2.style.height = '150px';
            cy.wait(150).then(() => {
              const runwayTop = Cypress.$(
                '.rx-virtual-scroll__runway',
              )[0].getBoundingClientRect().top;
              const item2Offset = Math.round(
                el2.getBoundingClientRect().top - runwayTop,
              );
              expect(
                viewport.getScrollTop(),
                'scrollTop stays at 350 when expanding visible item',
              ).to.eq(350);
              expect(
                item2Offset,
                'expanded item stays at top of viewport',
              ).to.eq(0);
            });
          });
        });
      });
    });
  });

  describe('Bug candidate: recycled observed view with same-height new item (RxaResizeObserver.remeasure)', () => {
    it('measures brand new items of identical height (!== tombstoneSize) when views are recycled in-place', () => {
      mountReview({
        items: generateItems(50, 0),
        containerHeight: 200,
        tombstoneSize: 50,
        dynamicSize: () => 120,
        trackBy: 'id',
        viewCache: 20,
        strategy: 'normal',
      }).then(({ fixture }) => {
        fixture.detectChanges();
        // Wait for initial items to stack at 0, 120, 240...
        cy.get('[data-cy=item]').should(($els) => {
          expect($els.length).to.be.greaterThan(2);
          $els.each((i, el) => {
            expect(extractTranslateY(el.getAttribute('style'))).to.eq(i * 120);
          });
        });
        cy.then(() => {
          // Replace ALL items with new IDs that have the EXACT SAME height (120px)
          fixture.componentRef.setInput('items', generateItems(50, 1000));
          fixture.detectChanges();
          cy.get('[data-id="1000"]').should('exist');
          cy.get('[data-cy=item]').should(($els) => {
            expect($els.length).to.be.greaterThan(2);
            $els.each((i, el) => {
              expect(
                extractTranslateY(el.getAttribute('style')),
                `replaced item ${i} positioned at ${i * 120}px (not tombstone ${i * 50}px)`,
              ).to.eq(i * 120);
            });
          });
        });
      });
    });

    it('measures partially replaced visible items of identical height when detached & re-inserted in one pass', () => {
      mountReview({
        items: generateItems(50, 0),
        containerHeight: 200,
        tombstoneSize: 50,
        dynamicSize: () => 120,
        trackBy: 'id',
        viewCache: 20,
        strategy: 'normal',
      }).then(({ fixture }) => {
        fixture.detectChanges();
        cy.get('[data-cy=item]').should(($els) => {
          expect($els.length).to.be.greaterThan(2);
          $els.each((i, el) => {
            expect(extractTranslateY(el.getAttribute('style'))).to.eq(i * 120);
          });
        });
        cy.then(() => {
          // Replace just the first item with a new item of the exact same height (120px)
          const rest = (fixture.componentInstance.items() as Item[]).slice(1);
          fixture.componentRef.setInput('items', [
            ...generateItems(1, 5000),
            ...rest,
          ]);
          fixture.detectChanges();
          cy.get('[data-id="5000"]').should('exist');
          cy.get('[data-cy=item]').should(($els) => {
            $els.each((i, el) => {
              expect(
                extractTranslateY(el.getAttribute('style')),
                `item ${i} after single replacement`,
              ).to.eq(i * 120);
            });
          });
        });
      });
    });
  });

  describe('Bug candidate: overflow transitions & ResizeObserver loop errors', () => {
    it('shrinks cleanly from overflowing to non-overflowing without ResizeObserver loop error and settles sentinel height', () => {
      const errors: string[] = [];
      cy.on('uncaught:exception', (err) => {
        errors.push(err.message);
        return false;
      });
      mountReview({
        items: generateItems(6),
        containerHeight: 200,
        tombstoneSize: 50, // initial 300 > 200 (overflowing)
        dynamicSize: () => 25, // measured 150 <= 200 (non-overflowing)
        strategy: 'normal',
      }).then(({ fixture }) => {
        fixture.detectChanges();
        const sentinel = fixture.debugElement.query(
          By.css('.rx-virtual-scroll__sentinel'),
        ).nativeElement as HTMLElement;
        cy.wrap(null).should(() => {
          expect(extractSentinelY(sentinel)).to.eq(6 * 25 - 1);
        });
        cy.get('[data-cy=item]').should(($els) => {
          expect($els.length).to.eq(6);
          $els.each((i, el) => {
            expect(extractTranslateY(el.getAttribute('style'))).to.eq(i * 25);
          });
        });
        cy.then(() => {
          expect(errors, 'no uncaught ResizeObserver errors').to.deep.eq([]);
        });
      });
    });

    it('grows cleanly from non-overflowing to overflowing via dynamic item expansion without ResizeObserver loop error', () => {
      const errors: string[] = [];
      cy.on('uncaught:exception', (err) => {
        errors.push(err.message);
        return false;
      });
      mountReview({
        items: generateItems(3),
        containerHeight: 200,
        tombstoneSize: 50, // 150 <= 200
        dynamicSize: () => 30, // 90 <= 200
        strategy: 'normal',
      }).then(({ fixture }) => {
        fixture.detectChanges();
        cy.get('[data-cy=item]').should('have.length', 3);
        cy.wait(100).then(() => {
          // Dynamically expand item 0 so total exceeds containerHeight (90 -> 260 > 200)
          Cypress.$('[data-id="0"]')[0].style.height = '200px';
          cy.get('[data-id="1"]').should(($el) => {
            expect(extractTranslateY($el.attr('style'))).to.eq(200);
          });
          cy.wait(100).then(() => {
            expect(errors, 'no uncaught ResizeObserver errors').to.deep.eq([]);
          });
        });
      });
    });

    it('rxVirtualScrollElement with before/after content shrinking across overflow threshold triggers no ResizeObserver loop error', () => {
      const errors: string[] = [];
      cy.on('uncaught:exception', (err) => {
        errors.push(err.message);
        return false;
      });
      mountReview(
        {
          items: generateItems(3),
          containerHeight: 200,
          tombstoneSize: 50, // 150 + 100 (before+after) = 250 > 200!
          dynamicSize: () => 50,
          strategy: 'normal',
        },
        ReviewCustomScrollElementTestComponent,
      ).then(({ fixture }) => {
        fixture.detectChanges();
        cy.get('[data-cy=item]').should('have.length', 3);
        cy.wait(100).then(() => {
          // Shrink all 3 items so total drops from 250 to 160 <= 200 (removes scrollbar)
          Cypress.$('[data-cy=item]').each((_, el) => {
            el.style.height = '20px';
          });
          cy.get('[data-id="2"]').should(($el) => {
            expect(extractTranslateY($el.attr('style'))).to.eq(40);
          });
          cy.wait(100).then(() => {
            expect(errors, 'no uncaught ResizeObserver errors').to.deep.eq([]);
          });
        });
      });
    });
  });

  describe('Bug candidate: synchronous strategy (native) & observeNextFrame', () => {
    it('observes views rendered with native strategy so subsequent dynamic size changes reposition', () => {
      mountReview({
        items: generateItems(50),
        containerHeight: 200,
        tombstoneSize: 50,
        dynamicSize: () => 50,
        strategy: 'native',
      }).then(({ fixture }) => {
        fixture.detectChanges();
        cy.get('[data-cy=item]').should('have.length.greaterThan', 3);
        cy.wait(100).then(() => {
          Cypress.$('[data-id="0"]')[0].style.height = '120px';
          cy.get('[data-id="1"]').should(($el) => {
            expect(extractTranslateY($el.attr('style'))).to.eq(120);
          });
        });
      });
    });

    it('handles rapid clear (items=[]) before observeNextFrame fires with native strategy and viewCache=0', () => {
      const errors: string[] = [];
      cy.on('uncaught:exception', (err) => {
        errors.push(err.message);
        return false;
      });
      mountReview({
        items: generateItems(50),
        containerHeight: 200,
        tombstoneSize: 50,
        dynamicSize: () => 60,
        viewCache: 0,
        strategy: 'native',
      }).then(({ fixture }) => {
        fixture.detectChanges();
        // Immediately clear before rAF fires
        fixture.componentRef.setInput('items', []);
        fixture.detectChanges();
        cy.wait(100).then(() => {
          expect(errors).to.deep.eq([]);
          // Repopulate and ensure it still works
          fixture.componentRef.setInput('items', generateItems(50, 100));
          fixture.detectChanges();
          cy.get('[data-id="101"]').should(($el) => {
            expect(extractTranslateY($el.attr('style'))).to.eq(60);
          });
        });
      });
    });
  });

  describe('Bug candidate: zero-height items on initial render', () => {
    it('measures 0px items accurately on initial render when overflowing', () => {
      mountReview({
        items: generateItems(50),
        containerHeight: 200,
        tombstoneSize: 50,
        dynamicSize: (item) => (item.id === 0 || item.id === 2 ? 0 : 60),
        strategy: 'normal',
      }).then(({ fixture }) => {
        fixture.detectChanges();
        cy.get('[data-id="0"]').should(($el) => {
          expect(extractTranslateY($el.attr('style'))).to.eq(0);
        });
        cy.get('[data-id="1"]').should(($el) => {
          expect(extractTranslateY($el.attr('style'))).to.eq(0);
        });
        cy.get('[data-id="2"]').should(($el) => {
          expect(extractTranslateY($el.attr('style'))).to.eq(60);
        });
        cy.get('[data-id="3"]').should(($el) => {
          expect(extractTranslateY($el.attr('style'))).to.eq(60);
        });
      });
    });
  });

  describe('Behavioral check: withResizeObserver=false still works', () => {
    it('measures and positions items synchronously when withResizeObserver is false', () => {
      mountReview({
        items: generateItems(50),
        containerHeight: 200,
        tombstoneSize: 50,
        dynamicSize: (item) => 40 + (item.id % 3) * 30,
        withResizeObserver: false,
        strategy: 'normal',
      }).then(({ fixture, component }) => {
        fixture.detectChanges();
        const items = component.items() as Item[];
        cy.get('[data-cy=item]').should(($els) => {
          expect($els.length).to.be.greaterThan(3);
          let pos = 0;
          $els.each((i, el) => {
            expect(extractTranslateY(el.getAttribute('style'))).to.eq(pos);
            pos += 40 + (items[i].id % 3) * 30;
          });
        });
      });
    });
  });
});
