import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  ErrorHandler,
  NgZone,
  PendingTasks,
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  provideRxRenderStrategies,
  RxRenderStrategiesConfig,
  RxStrategyProvider,
} from '@rx-angular/cdk/render-strategies';
import { PLATFORM } from '@rx-angular/cdk/ssr';
import { firstValueFrom, NEVER, Observable, Subject } from 'rxjs';
import { RxHydrate } from '../hydrate.directive';

@Component({
  selector: 'rx-host',
  template: `
    <p
      class="boundary"
      *rxHydrate="
        strategy;
        renderCallback: rendered$;
        parent: parent;
        patchZone: patchZone
      "
    >
      content
    </p>
  `,
  imports: [RxHydrate],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class Host {
  strategy: string | Observable<string> | undefined;
  rendered$ = new Subject<void>();
  parent = false;
  patchZone = true;
}

@Component({
  selector: 'rx-broken',
  template: '',
})
class Broken {
  constructor() {
    throw new Error('broken');
  }
}

@Component({
  selector: 'rx-broken-host',
  template: `<rx-broken *rxHydrate />`,
  imports: [RxHydrate, Broken],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class BrokenHost {}

@Component({
  selector: 'rx-nested-host',
  template: `
    <section *rxHydrate="'normal'; renderCallback: outer$">
      <p class="inner" *rxHydrate="'low'; renderCallback: inner$">inner</p>
    </section>
  `,
  imports: [RxHydrate],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class NestedHost {
  outer$ = new Subject<void>();
  inner$ = new Subject<void>();
}

@Component({
  selector: 'rx-branch-host',
  template: `
    @if (true) {
      <p class="boundary" *rxHydrate>content</p>
    }
  `,
  imports: [RxHydrate],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class BranchHost {}

/**
 * `serverRendered` decides whether the directive finds server DOM to claim:
 * it is what a page that was rendered on the server looks like to it.
 */
function setup(
  options: {
    serverRendered?: boolean;
    strategies?: RxRenderStrategiesConfig<string>;
    errorHandler?: ErrorHandler;
  } = {},
) {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: PLATFORM,
        useValue: {
          isServer: false,
          isBrowser: true,
          isServerRendered: options.serverRendered ?? true,
        },
      },
      options.strategies ? provideRxRenderStrategies(options.strategies) : [],
      options.errorHandler
        ? { provide: ErrorHandler, useValue: options.errorHandler }
        : [],
    ],
    teardown: { destroyAfterEach: true },
  });
}

const boundary = (fixture: ComponentFixture<unknown>): HTMLElement | null =>
  fixture.nativeElement.querySelector('.boundary');

/** Long enough for everything the scheduler has queued to have run. */
const flushed = () => new Promise((resolve) => setTimeout(resolve, 50));

/**
 * Whether the application gets stable. A pending task that is never released
 * keeps it unstable for good, so this is what tells a leak apart.
 */
const getsStable = (fixture: ComponentFixture<unknown>) =>
  Promise.race([
    fixture.whenStable().then(() => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 500)),
  ]);

describe('RxHydrate', () => {
  describe('without server DOM to claim', () => {
    beforeEach(() => setup({ serverRendered: false }));

    it('renders with the view that declares it', () => {
      const fixture = TestBed.createComponent(Host);
      fixture.detectChanges();

      expect(boundary(fixture)?.textContent?.trim()).toBe('content');
    });

    it('does not hold the application unstable', () => {
      const hold = vi.spyOn(TestBed.inject(PendingTasks), 'add');
      const fixture = TestBed.createComponent(Host);
      fixture.detectChanges();

      expect(hold).not.toHaveBeenCalled();
    });

    it('notifies the render callback', () => {
      const fixture = TestBed.createComponent(Host);
      const rendered = vi.fn();
      fixture.componentInstance.rendered$.subscribe(rendered);
      fixture.detectChanges();

      expect(rendered).toHaveBeenCalledTimes(1);
    });
  });

  describe('with server DOM to claim', () => {
    it('leaves the view out of the first change detection pass', () => {
      setup();
      const fixture = TestBed.createComponent(Host);
      fixture.detectChanges();

      expect(boundary(fixture)).toBeNull();
    });

    it('keeps the application unstable until the view is created', async () => {
      setup();
      const fixture = TestBed.createComponent(Host);
      fixture.detectChanges();
      expect(fixture.isStable()).toBe(false);

      await firstValueFrom(fixture.componentInstance.rendered$);

      expect(boundary(fixture)?.textContent?.trim()).toBe('content');
      expect(await getsStable(fixture)).toBe(true);
    });

    it('is stable again when the boundary is destroyed before its turn', async () => {
      setup();
      const fixture = TestBed.createComponent(Host);
      fixture.detectChanges();
      const rendered = vi.fn();
      fixture.componentInstance.rendered$.subscribe(rendered);

      fixture.destroy();

      expect(await getsStable(fixture)).toBe(true);
      expect(rendered).not.toHaveBeenCalled();
    });

    it('reports an error of the view and is stable again', async () => {
      const errorHandler = { handleError: vi.fn() };
      setup({ errorHandler });
      const fixture = TestBed.createComponent(BrokenHost);
      fixture.detectChanges();
      expect(fixture.isStable()).toBe(false);

      expect(await getsStable(fixture)).toBe(true);
      expect(errorHandler.handleError).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'broken' }),
      );
    });

    it('holds stability from one nested boundary to the next', async () => {
      setup();
      const fixture = TestBed.createComponent(NestedHost);
      const { outer$, inner$ } = fixture.componentInstance;
      let stableWhenOuterRendered: boolean | undefined;
      outer$.subscribe(() => (stableWhenOuterRendered = fixture.isStable()));
      const innerRendered = firstValueFrom(inner$);
      fixture.detectChanges();

      await innerRendered;

      expect(stableWhenOuterRendered).toBe(false);
      expect(fixture.nativeElement.querySelector('.inner')).not.toBeNull();
      expect(await getsStable(fixture)).toBe(true);
    });

    it('renders a view the client created itself at once', () => {
      setup();
      // The branch is built detached and inserted afterwards, which a view
      // that is being hydrated never is.
      const fixture = TestBed.createComponent(BranchHost);
      fixture.detectChanges();

      expect(boundary(fixture)).not.toBeNull();
    });

    it('renders at once after the application was stable', async () => {
      setup();
      const first = TestBed.createComponent(Host);
      first.detectChanges();
      await firstValueFrom(first.componentInstance.rendered$);
      await TestBed.inject(ApplicationRef).whenStable();
      await flushed();

      // Angular has discarded the unclaimed server DOM by now.
      const second = TestBed.createComponent(Host);
      second.detectChanges();

      expect(boundary(second)).not.toBeNull();
    });
  });

  describe('strategy', () => {
    const scheduledWith = () => {
      const strategyProvider = TestBed.inject(RxStrategyProvider);
      const schedule = vi.spyOn(strategyProvider, 'schedule');
      return () => schedule.mock.calls.map(([, options]) => options?.strategy);
    };

    it('is the primary strategy by default', async () => {
      setup({ strategies: { primaryStrategy: 'low' } });
      const strategies = scheduledWith();
      const fixture = TestBed.createComponent(Host);
      fixture.detectChanges();
      await firstValueFrom(fixture.componentInstance.rendered$);

      expect(strategies()).toEqual(['low']);
    });

    it('is the one that was passed', async () => {
      setup();
      const strategies = scheduledWith();
      const fixture = TestBed.createComponent(Host);
      fixture.componentInstance.strategy = 'userBlocking';
      fixture.detectChanges();
      await firstValueFrom(fixture.componentInstance.rendered$);

      expect(strategies()).toEqual(['userBlocking']);
    });

    it('falls back to the primary strategy for an unknown name', async () => {
      setup();
      const strategies = scheduledWith();
      const fixture = TestBed.createComponent(Host);
      fixture.componentInstance.strategy = 'nope';
      fixture.detectChanges();
      await firstValueFrom(fixture.componentInstance.rendered$);

      expect(strategies()).toEqual(['normal']);
      expect(boundary(fixture)).not.toBeNull();
    });

    it('renders with a strategy that does not run the work', async () => {
      setup();
      const fixture = TestBed.createComponent(Host);
      fixture.componentInstance.strategy = 'noop';
      const rendered = vi.fn();
      fixture.componentInstance.rendered$.subscribe(rendered);
      fixture.detectChanges();

      expect(boundary(fixture)).not.toBeNull();
      expect(rendered).toHaveBeenCalledTimes(1);
      expect(await getsStable(fixture)).toBe(true);
    });

    it('does not wait for a strategy that never arrives', async () => {
      setup();
      const strategies = scheduledWith();
      const fixture = TestBed.createComponent(Host);
      fixture.componentInstance.strategy = NEVER;
      fixture.detectChanges();
      await firstValueFrom(fixture.componentInstance.rendered$);

      expect(strategies()).toEqual(['normal']);
      expect(await getsStable(fixture)).toBe(true);
    });

    it('queues the boundary again when the strategy changes', async () => {
      setup();
      const strategies = scheduledWith();
      const fixture = TestBed.createComponent(Host);
      const strategy$ = new Subject<string>();
      fixture.componentInstance.strategy = strategy$;
      const rendered = vi.fn();
      fixture.componentInstance.rendered$.subscribe(rendered);
      fixture.detectChanges();

      strategy$.next('low');
      await flushed();

      expect(strategies()).toEqual(['normal', 'low']);
      expect(rendered).toHaveBeenCalledTimes(1);
      expect(fixture.nativeElement.querySelectorAll('.boundary').length).toBe(
        1,
      );
    });

    it('keeps the queued strategy when another input changes', async () => {
      setup();
      const strategies = scheduledWith();
      const fixture = TestBed.createComponent(Host);
      const strategy$ = new Subject<string>();
      fixture.componentInstance.strategy = strategy$;
      fixture.detectChanges();
      strategy$.next('low');

      fixture.componentInstance.parent = true;
      fixture.detectChanges();
      await firstValueFrom(fixture.componentInstance.rendered$);

      expect(strategies()).toEqual(['normal', 'low']);
    });

    it('keeps the queued strategy when the stream of strategies fails', async () => {
      const errorHandler = { handleError: vi.fn() };
      setup({ errorHandler });
      const fixture = TestBed.createComponent(Host);
      const strategy$ = new Subject<string>();
      fixture.componentInstance.strategy = strategy$;
      fixture.detectChanges();

      strategy$.error(new Error('no strategy'));
      await firstValueFrom(fixture.componentInstance.rendered$);

      expect(errorHandler.handleError).toHaveBeenCalledTimes(1);
      expect(boundary(fixture)).not.toBeNull();
    });
  });

  describe('parent', () => {
    it('does not change detect the declaring view by default', async () => {
      setup();
      const fixture = TestBed.createComponent(Host);
      const scheduleCD = vi.spyOn(
        TestBed.inject(RxStrategyProvider),
        'scheduleCD',
      );
      fixture.detectChanges();
      await firstValueFrom(fixture.componentInstance.rendered$);

      expect(scheduleCD).not.toHaveBeenCalled();
    });

    it('change detects the declaring view when asked to', async () => {
      setup();
      const fixture = TestBed.createComponent(Host);
      fixture.componentInstance.parent = true;
      const scheduleCD = vi.spyOn(
        TestBed.inject(RxStrategyProvider),
        'scheduleCD',
      );
      fixture.detectChanges();
      await firstValueFrom(fixture.componentInstance.rendered$);

      expect(scheduleCD).toHaveBeenCalledTimes(1);
      expect(scheduleCD.mock.calls[0][1]?.strategy).toBe('normal');
    });
  });

  describe('patchZone', () => {
    const scheduledInZone = async (patchZone: boolean) => {
      setup();
      const schedule = vi.spyOn(TestBed.inject(RxStrategyProvider), 'schedule');
      const fixture = TestBed.createComponent(Host);
      fixture.componentInstance.patchZone = patchZone;
      fixture.detectChanges();
      await firstValueFrom(fixture.componentInstance.rendered$);
      return schedule.mock.calls[0][1]?.patchZone;
    };

    it('creates the view inside of the zone by default', async () => {
      expect(await scheduledInZone(true)).toBe(TestBed.inject(NgZone));
    });

    it('creates the view outside of the zone when switched off', async () => {
      expect(await scheduledInZone(false)).toBe(false);
    });
  });
});
