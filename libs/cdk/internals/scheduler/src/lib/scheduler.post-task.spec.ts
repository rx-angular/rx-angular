import { ɵglobal } from '@angular/core';
import { PriorityLevel } from './schedulerPriorities';

type Priority = 'user-blocking' | 'user-visible' | 'background';

/** A fake `scheduler.postTask` that queues tasks until a test runs them. */
function installNativeScheduler() {
  const tasks: { callback: () => void; priority: Priority }[] = [];
  const postTask = vi.fn(
    (callback: () => void, options: { priority: Priority }) => {
      tasks.push({ callback, priority: options.priority });
      return Promise.resolve();
    },
  );
  ɵglobal.scheduler = { postTask };
  return {
    postTask,
    priorities: () => tasks.map((t) => t.priority),
    runNext: () => tasks.shift()?.callback(),
  };
}

describe('Scheduler with setPostTaskScheduling', () => {
  let now = 0;
  let native: ReturnType<typeof installNativeScheduler>;
  let Scheduler: typeof import('./scheduler');

  beforeEach(async () => {
    now = 0;
    vi.spyOn(ɵglobal.performance, 'now').mockImplementation(() => now);
    native = installNativeScheduler();
    // Every test gets a fresh scheduler with its module state.
    vi.resetModules();
    Scheduler = await import('./scheduler');
  });

  afterEach(() => {
    delete ɵglobal.scheduler;
    vi.restoreAllMocks();
  });

  const nextMacrotask = () =>
    new Promise<void>((resolve) => setTimeout(resolve));

  it('is off by default', async () => {
    const work = vi.fn();
    Scheduler.scheduleCallback(PriorityLevel.NormalPriority, work);

    await nextMacrotask();

    expect(native.postTask).not.toHaveBeenCalled();
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('continues the work loop in a postTask task', () => {
    Scheduler.setPostTaskScheduling(true);
    const work = vi.fn();

    Scheduler.scheduleCallback(PriorityLevel.NormalPriority, work);

    expect(native.priorities()).toEqual(['user-visible']);
    expect(work).not.toHaveBeenCalled();
    native.runNext();
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('runs queued work in one task until the frame budget is used', () => {
    Scheduler.setPostTaskScheduling(true);
    const log: string[] = [];
    Scheduler.scheduleCallback(PriorityLevel.NormalPriority, () => {
      log.push('A');
      now += 1;
    });
    Scheduler.scheduleCallback(PriorityLevel.NormalPriority, () => {
      log.push('B');
      now += 100;
    });
    Scheduler.scheduleCallback(PriorityLevel.NormalPriority, () => {
      log.push('C');
    });

    // One postTask for all three, not one per piece of work.
    expect(native.postTask).toHaveBeenCalledTimes(1);
    native.runNext();
    // B used up the budget: the loop yields and continues in a new task.
    expect(log).toEqual(['A', 'B']);
    expect(native.postTask).toHaveBeenCalledTimes(2);
    native.runNext();
    expect(log).toEqual(['A', 'B', 'C']);
  });

  it.each([
    [PriorityLevel.ImmediatePriority, 'user-blocking'],
    [PriorityLevel.UserBlockingPriority, 'user-blocking'],
    [PriorityLevel.NormalPriority, 'user-visible'],
    [PriorityLevel.LowPriority, 'background'],
    [PriorityLevel.IdlePriority, 'background'],
  ])('posts priority %s work as %s', (priority, expected) => {
    Scheduler.setPostTaskScheduling(true);

    Scheduler.scheduleCallback(priority, () => void 0);

    expect(native.priorities()).toEqual([expected]);
  });

  it('continues with the priority of the most urgent queued work', () => {
    Scheduler.setPostTaskScheduling(true);
    Scheduler.scheduleCallback(PriorityLevel.LowPriority, () => {
      now += 100;
      Scheduler.scheduleCallback(PriorityLevel.UserBlockingPriority, () => {
        // urgent work that arrived while the low priority work ran
      });
    });
    Scheduler.scheduleCallback(PriorityLevel.LowPriority, () => void 0);
    expect(native.priorities()).toEqual(['background']);

    native.runNext();

    expect(native.priorities()).toEqual(['user-blocking']);
  });

  it('uses the default host where postTask is missing', async () => {
    delete ɵglobal.scheduler;
    Scheduler.setPostTaskScheduling(true);
    const work = vi.fn();

    Scheduler.scheduleCallback(PriorityLevel.NormalPriority, work);
    await nextMacrotask();

    expect(work).toHaveBeenCalledTimes(1);
  });

  it('reports an error and continues with the next work', () => {
    Scheduler.setPostTaskScheduling(true);
    const reportError = vi.fn();
    ɵglobal.reportError = reportError;
    const error = new Error('work failed');
    const next = vi.fn();
    try {
      Scheduler.scheduleCallback(PriorityLevel.NormalPriority, () => {
        throw error;
      });
      Scheduler.scheduleCallback(PriorityLevel.NormalPriority, next);

      native.runNext();
      expect(reportError).toHaveBeenCalledWith(error);
      native.runNext();
      expect(next).toHaveBeenCalledTimes(1);
    } finally {
      delete ɵglobal.reportError;
    }
  });

  it('can be switched off again', async () => {
    Scheduler.setPostTaskScheduling(true);
    Scheduler.setPostTaskScheduling(false);
    const work = vi.fn();

    Scheduler.scheduleCallback(PriorityLevel.NormalPriority, work);
    await nextMacrotask();

    expect(native.postTask).not.toHaveBeenCalled();
    expect(work).toHaveBeenCalledTimes(1);
  });
});
