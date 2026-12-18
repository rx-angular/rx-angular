import { coalescingManager } from '@rx-angular/cdk/coalescing';
import { RX_CONCURRENT_STRATEGIES } from '../src/lib/concurrent-strategies';
import { RxStrategyCredentials } from '../src/lib/model';
import { RX_NATIVE_STRATEGIES } from '../src/lib/native-strategies';
import { onStrategy } from '../src/lib/onStrategy';

const strategies: [string, RxStrategyCredentials][] = [
  ...Object.entries(RX_CONCURRENT_STRATEGIES),
  ...Object.entries(RX_NATIVE_STRATEGIES).filter(([name]) => name !== 'noop'),
];

describe('strategy error handling', () => {
  describe.each(strategies)('%s', (_, strategy) => {
    it('should forward an error thrown by the work to the subscriber', async () => {
      const error = new Error('render error');
      const value = 42;
      const scope = {};
      const next = vi.fn();
      const errors: unknown[] = [];

      onStrategy(
        value,
        strategy,
        () => {
          throw error;
        },
        { scope },
      ).subscribe({ next, error: (e) => errors.push(e) });

      await vi.waitFor(() => expect(errors).toHaveLength(1));
      expect(errors[0]).toEqual([error, value]);
      expect(next).not.toHaveBeenCalled();
    });

    it('should release the coalescing scope when the work throws', async () => {
      const scope = {};
      const errors: unknown[] = [];

      onStrategy(
        42,
        strategy,
        () => {
          throw new Error('render error');
        },
        { scope },
      ).subscribe({ error: (e) => errors.push(e) });

      await vi.waitFor(() => expect(errors).toHaveLength(1));
      expect(coalescingManager.isCoalescing(scope)).toBe(false);
    });

    it('should render again on the same scope after the work threw', async () => {
      const scope = {};
      const work = vi.fn();
      const errors: unknown[] = [];

      onStrategy(
        1,
        strategy,
        () => {
          throw new Error('render error');
        },
        { scope },
      ).subscribe({ error: (e) => errors.push(e) });
      await vi.waitFor(() => expect(errors).toHaveLength(1));

      onStrategy(2, strategy, work, { scope }).subscribe();

      await vi.waitFor(() => expect(work).toHaveBeenCalledTimes(1));
    });
  });

  describe.each(Object.entries(RX_CONCURRENT_STRATEGIES))(
    '%s',
    (_, strategy) => {
      afterEach(() => vi.restoreAllMocks());

      it('should keep coalescing a render that the error callback schedules on the same scope', async () => {
        const scope = {};
        const recover = vi.fn();
        const add = vi.spyOn(coalescingManager, 'add');
        const remove = vi.spyOn(coalescingManager, 'remove');

        onStrategy(
          1,
          strategy,
          () => {
            throw new Error('render error');
          },
          { scope },
        ).subscribe({
          // runs before the failed render is torn down
          error: () => onStrategy(2, strategy, recover, { scope }).subscribe(),
        });

        await vi.waitFor(() => expect(recover).toHaveBeenCalledTimes(1));
        // Each render releases the scope once. A second release by the failed
        // render would have dropped the scope while the recovery was pending.
        expect(add).toHaveBeenCalledTimes(2);
        expect(remove).toHaveBeenCalledTimes(2);
        expect(coalescingManager.isCoalescing(scope)).toBe(false);
      });

      it('should throw the error of a work that ended its own render', async () => {
        const error = new Error('render error');
        const scope = {};
        const errors: unknown[] = [];
        const uncaught: unknown[] = [];
        // the test runner fails a run with an uncaught exception
        const listeners = process.listeners('uncaughtException');
        process.removeAllListeners('uncaughtException');
        process.on('uncaughtException', (e) => uncaught.push(e));
        try {
          const subscription = onStrategy(
            1,
            strategy,
            () => {
              // what a switchMap does when the work pushes the next value
              subscription.unsubscribe();
              throw error;
            },
            { scope },
          ).subscribe({ error: (e) => errors.push(e) });

          // nobody is subscribed anymore, so the error must not get lost
          await vi.waitFor(() => expect(uncaught).toEqual([error]));
          expect(errors).toEqual([]);
          expect(coalescingManager.isCoalescing(scope)).toBe(false);
        } finally {
          process.removeAllListeners('uncaughtException');
          listeners.forEach((listener) =>
            process.on('uncaughtException', listener),
          );
        }
      });
    },
  );
});
