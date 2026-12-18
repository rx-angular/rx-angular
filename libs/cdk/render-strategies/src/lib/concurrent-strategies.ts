import { NgZone } from '@angular/core';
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
  behavior: ({ work, scope, ngZone }) => {
    return (o$) =>
      o$.pipe(
        scheduleOnQueue(work, {
          ngZone,
          priority: PriorityLevel.ImmediatePriority,
          scope,
        }),
      );
  },
};

const userBlockingStrategy: RxStrategyCredentials = {
  name: 'userBlocking',
  work: (cdRef) => cdRef.detectChanges(),
  behavior: ({ work, scope, ngZone }) => {
    return (o$) =>
      o$.pipe(
        scheduleOnQueue(work, {
          ngZone,
          priority: PriorityLevel.UserBlockingPriority,
          scope,
        }),
      );
  },
};

const normalStrategy: RxStrategyCredentials = {
  name: 'normal',
  work: (cdRef) => cdRef.detectChanges(),
  behavior: ({ work, scope, ngZone }) => {
    return (o$) =>
      o$.pipe(
        scheduleOnQueue(work, {
          ngZone,
          priority: PriorityLevel.NormalPriority,
          scope,
        }),
      );
  },
};

const lowStrategy: RxStrategyCredentials = {
  name: 'low',
  work: (cdRef) => cdRef.detectChanges(),
  behavior: ({ work, scope, ngZone }) => {
    return (o$) =>
      o$.pipe(
        scheduleOnQueue(work, {
          ngZone,
          priority: PriorityLevel.LowPriority,
          scope,
        }),
      );
  },
};

const idleStrategy: RxStrategyCredentials = {
  name: 'idle',
  work: (cdRef) => cdRef.detectChanges(),
  behavior: ({ work, scope, ngZone }) => {
    return (o$) =>
      o$.pipe(
        scheduleOnQueue(work, {
          ngZone,
          priority: PriorityLevel.IdlePriority,
          scope,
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
  },
): MonoTypeOperatorFunction<T> {
  const scope = (options.scope as Record<string, unknown>) || {};
  return (o$: Observable<T>): Observable<T> =>
    o$.pipe(
      filter(() => !coalescingManager.isCoalescing(scope)),
      switchMap((v) =>
        new Observable<T>((subscriber) => {
          coalescingManager.add(scope);
          // Release the scope once per task. The work releases it, and so does
          // the teardown that follows: a second release would undo the `add`
          // of a render that an error or next callback scheduled on the same
          // scope in between, and that render would no longer coalesce.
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
              // The scheduler runs this callback outside of the rxjs chain:
              // an error thrown here would otherwise escape as an uncaught
              // exception, never reach the subscriber (and Angular's
              // ErrorHandler), and leave the scope marked as coalescing.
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
              if (failed) {
                if (subscriber.closed) {
                  // The work ended its own render (it pushed the next value,
                  // for example) before it threw. Nobody is left to receive
                  // the error: throw it, so it does not get lost.
                  throw error;
                }
                subscriber.error(error);
              } else {
                subscriber.next(v);
              }
            },
            { delay: options.delay, ngZone: options.ngZone },
          );
          return () => {
            release();
            cancelCallback(task);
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
