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
});
