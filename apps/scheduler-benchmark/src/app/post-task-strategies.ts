import { NgZone } from '@angular/core';
import { coalescingManager, coalescingObj } from '@rx-angular/cdk/coalescing';
import { RxStrategyCredentials } from '@rx-angular/cdk/render-strategies';
import { MonoTypeOperatorFunction, Observable } from 'rxjs';
import { filter, mapTo, switchMap } from 'rxjs/operators';

/**
 * The scheduling of PR #1672 ("add native `postTask` scheduling support"):
 * every piece of render work is its own `scheduler.postTask` task, with the
 * priority mapped to `user-blocking`, `user-visible` or `background`. The
 * browser decides when each task runs. Nothing batches work into a frame
 * budget.
 *
 * Ported onto the current `scheduleOnQueue`, with its error handling, and it
 * runs the work in the `NgZone` like the other concurrent strategies, so the
 * benchmark compares the scheduling only. The PR itself dropped the `NgZone`.
 */

type PostTaskPriority = 'user-blocking' | 'user-visible' | 'background';

interface NativeScheduler {
  postTask(
    callback: () => void,
    options: { priority?: PostTaskPriority; signal?: AbortSignal },
  ): Promise<void>;
}

const nativeScheduler = (globalThis as { scheduler?: NativeScheduler })
  .scheduler;

function scheduleOnPostTask<T>(
  work: () => void,
  options: {
    priority: PostTaskPriority;
    scope?: coalescingObj;
    ngZone?: NgZone;
  },
): MonoTypeOperatorFunction<T> {
  const scope = (options.scope as Record<string, unknown>) || {};
  return (o$: Observable<T>): Observable<T> =>
    o$.pipe(
      filter(() => !coalescingManager.isCoalescing(scope)),
      switchMap((v) =>
        new Observable<T>((subscriber) => {
          coalescingManager.add(scope);
          let released = false;
          const release = () => {
            if (!released) {
              released = true;
              coalescingManager.remove(scope);
            }
          };
          const controller = new AbortController();
          if (!nativeScheduler) {
            subscriber.error(new Error('scheduler.postTask is not supported'));
            return;
          }
          nativeScheduler
            .postTask(
              () => {
                try {
                  if (options.ngZone) {
                    options.ngZone.run(work);
                  } else {
                    work();
                  }
                } catch (error) {
                  release();
                  subscriber.error(error);
                  return;
                }
                release();
                subscriber.next(v);
              },
              { priority: options.priority, signal: controller.signal },
            )
            // An aborted task rejects. The teardown aborts it on purpose.
            .catch(() => void 0);
          return () => {
            release();
            controller.abort();
          };
        }).pipe(mapTo(v)),
      ),
    );
}

function postTaskStrategy(
  name: string,
  priority: PostTaskPriority,
): RxStrategyCredentials {
  return {
    name,
    work: (cdRef) => cdRef.detectChanges(),
    behavior:
      ({ work, scope, ngZone }) =>
      (o$) =>
        o$.pipe(scheduleOnPostTask(work, { priority, scope, ngZone })),
  };
}

export const POST_TASK_STRATEGIES = {
  postTaskUserBlocking: postTaskStrategy(
    'postTaskUserBlocking',
    'user-blocking',
  ),
  postTaskUserVisible: postTaskStrategy('postTaskUserVisible', 'user-visible'),
  postTaskBackground: postTaskStrategy('postTaskBackground', 'background'),
};
