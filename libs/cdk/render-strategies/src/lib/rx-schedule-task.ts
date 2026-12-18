import { NgZone } from '@angular/core';
import {
  cancelCallback,
  PriorityLevel,
  scheduleCallback,
} from '@rx-angular/cdk/internals/scheduler';
import { RxConcurrentStrategyNames } from './model';

const strategiesPrio: Record<RxConcurrentStrategyNames, PriorityLevel> = {
  immediate: PriorityLevel.ImmediatePriority,
  userBlocking: PriorityLevel.UserBlockingPriority,
  normal: PriorityLevel.NormalPriority,
  low: PriorityLevel.LowPriority,
  idle: PriorityLevel.IdlePriority,
};

const defaultStrategy: RxConcurrentStrategyNames = 'normal';

/**
 * Options of {@link rxScheduleTask}.
 */
export interface RxScheduleTaskOptions {
  /**
   * The concurrent strategy that sets the priority of the task.
   * Defaults to `normal`.
   */
  strategy?: RxConcurrentStrategyNames;
  /**
   * Time in milliseconds to wait before the task is queued. Without it, the
   * task is queued right away.
   */
  delay?: number;
  /**
   * Runs the work inside of the given `NgZone`. Without it, the work runs
   * outside of the Angular zone.
   */
  ngZone?: NgZone;
}

/**
 * @description
 * Schedules a function on the concurrent scheduler, with the priority of a
 * concurrent strategy. The scheduler runs it in a later task and yields to the
 * browser between tasks once the frame budget is used up, so scheduled work
 * does not block user input or rendering.
 *
 * Use it for work that does not have to happen right now, like persisting
 * state, tracking, or preparing data.
 *
 * @example
 * const cancel = rxScheduleTask(
 *   () => localStorage.setItem('draft', JSON.stringify(draft)),
 *   { strategy: 'idle' },
 * );
 *
 * // drop the task, if it did not run yet
 * cancel();
 *
 * @param work The function to schedule. It is called without arguments, and
 * its return value is ignored.
 * @param options The strategy, an optional delay, and the zone to run in.
 * @returns A function that cancels the task. It does nothing once the work
 * ran.
 */
export function rxScheduleTask(
  work: () => void,
  options: RxScheduleTaskOptions = {},
): () => void {
  const { strategy = defaultStrategy, delay, ngZone } = options;
  const task = scheduleCallback(
    strategiesPrio[strategy],
    () => {
      // the scheduler runs a returned function as continuation of the task:
      // never hand it the return value of the work
      work();
    },
    { delay, ngZone },
  );
  return () => {
    cancelCallback(task);
  };
}
