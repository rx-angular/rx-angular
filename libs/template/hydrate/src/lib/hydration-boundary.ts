import { type RxHydrationBoundary } from '@rx-angular/cdk/ssr';
import { pipe } from 'rxjs';
import { finalize, tap } from 'rxjs/operators';

/** @internal */
export function createBoundary(
  hold: RxHydrationBoundary['hold'],
): RxHydrationBoundary {
  return {
    hold,
    holdWhile: (render) => {
      let release: VoidFunction | null = null;
      const start = () => {
        release ??= hold();
      };
      const end = () => {
        release?.();
        release = null;
      };
      return pipe(tap(start), render, tap(end), finalize(end));
    },
  };
}
