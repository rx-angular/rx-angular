import { NgZone } from '@angular/core';
import {
  PriorityLevel,
  scheduleCallback,
} from '@rx-angular/cdk/internals/scheduler';
import { RxConcurrentStrategyNames } from '../src/lib/model';
import { rxScheduleTask } from '../src/lib/rx-schedule-task';

/**
 * Resolves once the scheduler ran every task that is queued by now: an idle
 * task runs after all others. Delayed tasks are not queued yet.
 */
const queueDrained = () =>
  new Promise<void>((resolve) => {
    scheduleCallback(PriorityLevel.IdlePriority, () => resolve());
  });

describe('rxScheduleTask', () => {
  it('should run the work in a later task', async () => {
    const work = vi.fn();

    rxScheduleTask(work);

    expect(work).not.toHaveBeenCalled();
    await queueDrained();
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('should call the work without arguments', async () => {
    const work = vi.fn();

    rxScheduleTask(work);

    await queueDrained();
    expect(work).toHaveBeenCalledWith();
  });

  it('should not run a function returned by the work', async () => {
    const returned = vi.fn();

    rxScheduleTask(() => returned);

    await queueDrained();
    expect(returned).not.toHaveBeenCalled();
  });

  it('should run tasks in the order of their strategy', async () => {
    const order: RxConcurrentStrategyNames[] = [];
    const strategies: RxConcurrentStrategyNames[] = [
      'idle',
      'low',
      'normal',
      'userBlocking',
      'immediate',
    ];

    strategies.forEach((strategy) =>
      rxScheduleTask(() => order.push(strategy), { strategy }),
    );

    await queueDrained();
    expect(order).toEqual([
      'immediate',
      'userBlocking',
      'normal',
      'low',
      'idle',
    ]);
  });

  it('should run tasks of the same strategy in the order they were scheduled', async () => {
    const order: number[] = [];

    rxScheduleTask(() => order.push(1), { strategy: 'low' });
    rxScheduleTask(() => order.push(2), { strategy: 'low' });
    rxScheduleTask(() => order.push(3), { strategy: 'low' });

    await queueDrained();
    expect(order).toEqual([1, 2, 3]);
  });

  it('should use the normal strategy by default', async () => {
    const order: string[] = [];

    rxScheduleTask(() => order.push('low'), { strategy: 'low' });
    rxScheduleTask(() => order.push('default'));
    rxScheduleTask(() => order.push('userBlocking'), {
      strategy: 'userBlocking',
    });

    await queueDrained();
    expect(order).toEqual(['userBlocking', 'default', 'low']);
  });

  it('should run the work after the delay', async () => {
    const work = vi.fn();
    const delay = 200;
    const scheduledAt = performance.now();

    rxScheduleTask(work, { delay });

    await queueDrained();
    expect(work).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(work).toHaveBeenCalledTimes(1));
    // timers may fire a fraction of a millisecond early
    expect(performance.now() - scheduledAt).toBeGreaterThanOrEqual(delay - 1);
  });

  it('should run the work inside of the given zone', async () => {
    let inZone = false;
    const ngZone = {
      run: vi.fn((fn: () => void) => {
        inZone = true;
        try {
          return fn();
        } finally {
          inZone = false;
        }
      }),
    };
    const ranInZone: boolean[] = [];

    rxScheduleTask(() => ranInZone.push(inZone), {
      ngZone: ngZone as unknown as NgZone,
    });

    await queueDrained();
    expect(ranInZone).toEqual([true]);
  });

  it('should not run the work once it is canceled', async () => {
    const work = vi.fn();

    const cancel = rxScheduleTask(work);
    cancel();

    await queueDrained();
    expect(work).not.toHaveBeenCalled();
  });

  it('should not run delayed work once it is canceled', async () => {
    const work = vi.fn();
    const after = vi.fn();
    const delay = 20;

    const cancel = rxScheduleTask(work, { delay });
    rxScheduleTask(after, { delay: delay + 1 });
    cancel();

    await vi.waitFor(() => expect(after).toHaveBeenCalledTimes(1));
    expect(work).not.toHaveBeenCalled();
  });

  it('should only cancel its own task', async () => {
    const canceled = vi.fn();
    const kept = vi.fn();

    const cancel = rxScheduleTask(canceled);
    rxScheduleTask(kept);
    cancel();

    await queueDrained();
    expect(canceled).not.toHaveBeenCalled();
    expect(kept).toHaveBeenCalledTimes(1);
  });

  it('should ignore a cancel after the work ran', async () => {
    const work = vi.fn();

    const cancel = rxScheduleTask(work);
    await queueDrained();

    expect(() => cancel()).not.toThrow();
    expect(work).toHaveBeenCalledTimes(1);
  });
});
