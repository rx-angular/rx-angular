import { ApplicationRef, PendingTasks } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RX_CONCURRENT_STRATEGIES } from '../src/lib/concurrent-strategies';
import { provideRxRenderStrategies } from '../src/lib/config';
import { RxStrategyCredentials } from '../src/lib/model';
import { RX_NATIVE_STRATEGIES } from '../src/lib/native-strategies';
import { onStrategy } from '../src/lib/onStrategy';
import { RxStrategyProvider } from '../src/lib/strategy-provider.service';

// the strategies that defer the work without Angular noticing it
const deferringStrategies = [
  ...Object.keys(RX_CONCURRENT_STRATEGIES),
  RX_NATIVE_STRATEGIES.local.name,
];

/** counts the tasks that are open, like the `PendingTasks` of an app */
function fakePendingTasks() {
  const tasks = { open: 0, added: 0 };
  const pendingTasks = {
    add: () => {
      tasks.open++;
      tasks.added++;
      let done = false;
      return () => {
        if (!done) {
          done = true;
          tasks.open--;
        }
      };
    },
  } as unknown as PendingTasks;
  return { tasks, pendingTasks };
}

/** binds a strategy to pending tasks, as the `RxStrategyProvider` does */
function bind(
  strategy: RxStrategyCredentials,
  pendingTasks: PendingTasks,
): RxStrategyCredentials {
  return {
    ...strategy,
    behavior: (params) => strategy.behavior({ ...params, pendingTasks }),
  };
}

describe('strategies and pending tasks', () => {
  describe('RxStrategyProvider', () => {
    function setup() {
      const strategyProvider = TestBed.inject(RxStrategyProvider);
      const appRef = TestBed.inject(ApplicationRef);
      let stable: boolean | undefined;
      const subscription = appRef.isStable.subscribe((s) => (stable = s));
      return {
        strategyProvider,
        isStable: () => stable,
        whenStable: () => appRef.whenStable(),
        destroy: () => subscription.unsubscribe(),
      };
    }

    describe.each(deferringStrategies)('%s', (strategy) => {
      it('should keep the app unstable until the scheduled work ran', async () => {
        const { strategyProvider, isStable, whenStable, destroy } = setup();
        const work = vi.fn();
        expect(isStable()).toBe(true);

        strategyProvider.schedule(work, { strategy }).subscribe();

        expect(work).not.toHaveBeenCalled();
        expect(isStable()).toBe(false);
        await whenStable();
        expect(work).toHaveBeenCalledTimes(1);
        destroy();
      });

      it('should keep the app unstable until the work of scheduleCD ran', async () => {
        const { strategyProvider, isStable, whenStable, destroy } = setup();
        const cdRef = { detectChanges: vi.fn(), markForCheck: vi.fn() };
        const afterCD = vi.fn();

        strategyProvider.scheduleCD(cdRef as any, { strategy, afterCD });

        expect(isStable()).toBe(false);
        await whenStable();
        expect(afterCD).toHaveBeenCalledTimes(1);
        destroy();
      });

      it('should let the app get stable when the scheduled work is canceled', async () => {
        const { strategyProvider, isStable, whenStable, destroy } = setup();
        const work = vi.fn();

        const subscription = strategyProvider
          .schedule(work, { strategy })
          .subscribe();
        expect(isStable()).toBe(false);
        subscription.unsubscribe();

        await whenStable();
        expect(work).not.toHaveBeenCalled();
        destroy();
      });

      it('should let the app get stable when the work throws', async () => {
        const { strategyProvider, whenStable, destroy } = setup();
        const errors: unknown[] = [];

        strategyProvider
          .schedule(
            () => {
              throw new Error('render error');
            },
            { strategy },
          )
          .subscribe({ error: (e) => errors.push(e) });

        await whenStable();
        expect(errors).toHaveLength(1);
        destroy();
      });

      it('should keep the app unstable for work that the scheduled work schedules', async () => {
        const { strategyProvider, whenStable, destroy } = setup();
        const followUp = vi.fn();

        strategyProvider
          .schedule(() => void 0, { strategy })
          .subscribe(() => {
            strategyProvider.schedule(followUp, { strategy }).subscribe();
          });

        await whenStable();
        expect(followUp).toHaveBeenCalledTimes(1);
        destroy();
      });
    });

    it('should hand the pending tasks to custom strategies', () => {
      const behavior = vi.fn(() => (o$) => o$);
      TestBed.configureTestingModule({
        providers: [
          provideRxRenderStrategies({
            primaryStrategy: 'custom',
            customStrategies: {
              custom: { name: 'custom', work: () => void 0, behavior },
            },
          }),
        ],
      });
      const strategyProvider = TestBed.inject(RxStrategyProvider);

      strategyProvider.schedule(() => void 0).subscribe();

      expect(behavior).toHaveBeenCalledWith(
        expect.objectContaining({
          pendingTasks: TestBed.inject(PendingTasks),
        }),
      );
    });

    it('should not change the strategies of the config', () => {
      const strategyProvider = TestBed.inject(RxStrategyProvider);

      expect(strategyProvider.config.customStrategies.normal).toBe(
        RX_CONCURRENT_STRATEGIES.normal,
      );
      expect(strategyProvider.strategies.normal).not.toBe(
        RX_CONCURRENT_STRATEGIES.normal,
      );
    });

    it('should work without pending tasks', async () => {
      const strategyProvider = new RxStrategyProvider(null);
      const work = vi.fn();

      strategyProvider.schedule(work, { strategy: 'normal' }).subscribe();

      await vi.waitFor(() => expect(work).toHaveBeenCalledTimes(1));
      expect(strategyProvider.strategies.normal).toBe(
        RX_CONCURRENT_STRATEGIES.normal,
      );
    });
  });

  describe.each(deferringStrategies)('%s', (name) => {
    const strategy: RxStrategyCredentials =
      RX_CONCURRENT_STRATEGIES[name] ?? RX_NATIVE_STRATEGIES[name];

    it('should hold one task per scheduled work', async () => {
      const { tasks, pendingTasks } = fakePendingTasks();
      const work = vi.fn();

      onStrategy(1, bind(strategy, pendingTasks), work).subscribe();
      onStrategy(2, bind(strategy, pendingTasks), work).subscribe();

      expect(tasks.open).toBe(2);
      await vi.waitFor(() => expect(work).toHaveBeenCalledTimes(2));
      expect(tasks.open).toBe(0);
      expect(tasks.added).toBe(2);
    });

    it('should not hold a task for a render that is coalesced away', async () => {
      const { tasks, pendingTasks } = fakePendingTasks();
      const scope = {};
      const work = vi.fn();
      const bound = bind(strategy, pendingTasks);

      onStrategy(1, bound, work, { scope }).subscribe();
      // never renders and never completes: the scope renders already
      const coalesced = onStrategy(2, bound, work, { scope }).subscribe();

      await vi.waitFor(() => expect(work).toHaveBeenCalledTimes(1));
      expect(tasks.open).toBe(0);
      coalesced.unsubscribe();
      expect(tasks.open).toBe(0);
    });

    it('should only hold the tasks of the app that scheduled the work', async () => {
      const app1 = fakePendingTasks();
      const app2 = fakePendingTasks();
      const work = vi.fn();

      onStrategy(1, bind(strategy, app1.pendingTasks), work).subscribe();

      expect(app1.tasks.open).toBe(1);
      expect(app2.tasks.open).toBe(0);
      await vi.waitFor(() => expect(work).toHaveBeenCalledTimes(1));
      expect(app1.tasks.open).toBe(0);
      expect(app2.tasks.added).toBe(0);
    });

    it('should not need pending tasks', async () => {
      const work = vi.fn();

      onStrategy(1, strategy, work).subscribe();

      await vi.waitFor(() => expect(work).toHaveBeenCalledTimes(1));
    });
  });
});
