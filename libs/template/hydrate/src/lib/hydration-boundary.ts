import { type RxHydrationBoundary } from '@rx-angular/cdk/ssr';
import { defer } from 'rxjs';
import { finalize, tap } from 'rxjs/operators';

/** @internal */
export function createBoundary(
  hold: RxHydrationBoundary['hold'],
): RxHydrationBoundary {
  return {
    hold,
    holdWhile: (render) => (values$) =>
      defer(() => {
        let release: VoidFunction | null = null;
        const start = () => {
          release ??= hold();
        };
        const end = () => {
          release?.();
          release = null;
        };
        return values$.pipe(tap(start), render, tap(end), finalize(end));
      }),
  };
}
