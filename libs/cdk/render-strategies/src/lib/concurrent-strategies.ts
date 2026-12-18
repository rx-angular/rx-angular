import { NgZone, PendingTasks } from '@angular/core';
import { coalescingManager, coalescingObj } from '@rx-angular/cdk/coalescing';
import {
  cancelCallback,
  forceFrameRate,
  PriorityLevel,
  scheduleCallback,
} from '@rx-angular/cdk/internals/scheduler';
import { MonoTypeOperatorFunction, Observable } from 'rxjs';
import { filter, mapTo, switchMap } from 'rxjs/operators';
import {
  RxConcurrentStrategyNames,
  RxCustomStrategyCredentials,
  RxStrategyCredentials,
} from './model';

// set default to 60fps
forceFrameRate(60);

const immediateStrategy: RxStrategyCredentials = {
  name: 'immediate',
  work: (cdRef) => cdRef.detectChanges(),
  behavior: ({ work, scope, ngZone, pendingTasks }) => {
    return (o$) =>
      o$.pipe(
        scheduleOnQueue(work, {
          ngZone,
          priority: PriorityLevel.ImmediatePriority,
          scope,
          pendingTasks,
        }),
      );
  },
};

const userBlockingStrategy: RxStrategyCredentials = {
  name: 'userBlocking',
  work: (cdRef) => cdRef.detectChanges(),
  behavior: ({ work, scope, ngZone, pendingTasks }) => {
    return (o$) =>
      o$.pipe(
        scheduleOnQueue(work, {
          ngZone,
          priority: PriorityLevel.UserBlockingPriority,
          scope,
          pendingTasks,
        }),
      );
  },
};

const normalStrategy: RxStrategyCredentials = {
  name: 'normal',
  work: (cdRef) => cdRef.detectChanges(),
  behavior: ({ work, scope, ngZone, pendingTasks }) => {
    return (o$) =>
      o$.pipe(
        scheduleOnQueue(work, {
          ngZone,
          priority: PriorityLevel.NormalPriority,
          scope,
          pendingTasks,
        }),
      );
  },
};

const lowStrategy: RxStrategyCredentials = {
  name: 'low',
  work: (cdRef) => cdRef.detectChanges(),
  behavior: ({ work, scope, ngZone, pendingTasks }) => {
    return (o$) =>
      o$.pipe(
        scheduleOnQueue(work, {
          ngZone,
          priority: PriorityLevel.LowPriority,
          scope,
          pendingTasks,
        }),
      );
  },
};

const idleStrategy: RxStrategyCredentials = {
  name: 'idle',
  work: (cdRef) => cdRef.detectChanges(),
  behavior: ({ work, scope, ngZone, pendingTasks }) => {
    return (o$) =>
      o$.pipe(
        scheduleOnQueue(work, {
          ngZone,
          priority: PriorityLevel.IdlePriority,
          scope,
          pendingTasks,
        }),
      );
  },
};

function scheduleOnQueue<T>(
  work: (...args: any[]) => void,
  options: {
    priority: PriorityLevel;
    scope: coalescingObj;
    delay?: number;
    ngZone: NgZone;
    pendingTasks?: PendingTasks;
  },
): MonoTypeOperatorFunction<T> {
  const scope = (options.scope as Record<string, unknown>) || {};
  return (o$: Observable<T>): Observable<T> =>
    o$.pipe(
      filter(() => !coalescingManager.isCoalescing(scope)),
      switchMap((v) =>
        new Observable<T>((subscriber) => {
          coalescingManager.add(scope);
          // the app is not stable as long as the work is queued
          const done = options.pendingTasks?.add();
          // released once: by the work, or by the teardown if it comes first
          let released = false;
          const release = () => {
            if (!released) {
              released = true;
              coalescingManager.remove(scope);
            }
          };
          const task = scheduleCallback(
            options.priority,
            () => {
              // runs outside of the rxjs chain: hand an error to the subscriber
              let failed = false;
              let error: unknown;
              try {
                work();
              } catch (e) {
                failed = true;
                error = e;
              } finally {
                release();
              }
              try {
                if (failed) {
                  if (subscriber.closed) {
                    // the work ended its own render: do not lose the error
                    throw error;
                  }
                  subscriber.error(error);
                } else {
                  subscriber.next(v);
                }
              } finally {
                // after the emission: a render it schedules takes over first
                done?.();
              }
            },
            { delay: options.delay, ngZone: options.ngZone },
          );
          return () => {
            release();
            cancelCallback(task);
            done?.();
          };
        }).pipe(mapTo(v)),
      ),
    );
}

export type RxConcurrentStrategies =
  RxCustomStrategyCredentials<RxConcurrentStrategyNames>;
export const RX_CONCURRENT_STRATEGIES: RxConcurrentStrategies = {
  immediate: immediateStrategy,
  userBlocking: userBlockingStrategy,
  normal: normalStrategy,
  low: lowStrategy,
  idle: idleStrategy,
};
