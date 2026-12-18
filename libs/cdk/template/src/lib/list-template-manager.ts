import {
  EmbeddedViewRef,
  IterableChanges,
  IterableDiffer,
  IterableDiffers,
  NgIterable,
  TemplateRef,
  TrackByFunction,
} from '@angular/core';
import {
  onStrategy,
  RxStrategyCredentials,
  RxStrategyNames,
  strategyHandling,
} from '@rx-angular/cdk/render-strategies';
import { combineLatest, MonoTypeOperatorFunction, Observable, of } from 'rxjs';
import {
  catchError,
  distinctUntilChanged,
  map,
  switchMap,
  tap,
} from 'rxjs/operators';
import {
  RxListViewComputedContext,
  RxListViewContext,
} from './list-view-context';
import { getTemplateHandler } from './list-view-handler';
import {
  RxListTemplateChange,
  RxListTemplateChangeType,
  RxListTemplateSettings,
  RxRenderSettings,
} from './model';
import { createErrorHandler } from './render-error';
import { notifyAllParentsIfNeeded } from './utils';

export interface RxListManager<T> {
  nextStrategy: (config: RxStrategyNames | Observable<RxStrategyNames>) => void;

  render(changes$: Observable<NgIterable<T>>): Observable<NgIterable<T> | null>;
}

export function createListTemplateManager<
  T,
  C extends RxListViewContext<T>,
>(config: {
  renderSettings: RxRenderSettings;
  templateSettings: RxListTemplateSettings<T, C, RxListViewComputedContext> & {
    templateRef: TemplateRef<C>;
  };
  trackBy: TrackByFunction<T>;
  iterableDiffers: IterableDiffers;
}): RxListManager<T> {
  const { templateSettings, renderSettings, trackBy, iterableDiffers } = config;
  const {
    defaultStrategyName,
    strategies,
    cdRef: injectingViewCdRef,
    patchZone,
    parent,
  } = renderSettings;
  const errorHandler = createErrorHandler(renderSettings.errorHandler);
  const ngZone = patchZone ? patchZone : undefined;
  const strategyHandling$ = strategyHandling(defaultStrategyName, strategies);

  let _differ: IterableDiffer<T> | undefined;
  function getDiffer(values: NgIterable<T>): IterableDiffer<T> | null {
    if (_differ) {
      return _differ;
    }
    return values
      ? (_differ = iterableDiffers.find(values).create(trackBy))
      : null;
  }
  //               type,  context
  /* TODO (regarding createView): this is currently not in use. for the list-manager this would mean to provide
   functions for not only create. developers than should have to provide create, move, remove,... the whole thing.
   i don't know if this is the right decision for a first RC */
  const listViewHandler = getTemplateHandler({
    ...templateSettings,
    initialTemplateRef: templateSettings.templateRef,
  });
  const viewContainerRef = templateSettings.viewContainerRef;

  let notifyParent = false;
  let changesArr: RxListTemplateChange[];
  let partiallyFinished = false;

  return {
    nextStrategy(nextConfig: Observable<RxStrategyNames>): void {
      strategyHandling$.next(nextConfig);
    },
    render(
      values$: Observable<NgIterable<T>>,
    ): Observable<NgIterable<T> | null> {
      return values$.pipe(render());
    },
  };

  /**
   * @param keepPartiallyFinished whether the views may still differ from the
   * differ after the error, so the next diff has to start from the rendered
   * views
   */
  function handleError(keepPartiallyFinished: () => boolean = () => false) {
    return (o$) =>
      o$.pipe(
        catchError((err: Error) => {
          partiallyFinished = keepPartiallyFinished();
          errorHandler.handleError(err);
          return of(null);
        }),
      );
  }

  function render(): MonoTypeOperatorFunction<NgIterable<T> | null> {
    return (o$: Observable<NgIterable<T>>): Observable<NgIterable<T> | null> =>
      combineLatest([
        o$,
        strategyHandling$.strategy$.pipe(distinctUntilChanged()),
      ]).pipe(
        map(([iterable, strategy]) => {
          try {
            const differ = getDiffer(iterable);
            let changes: IterableChanges<T>;
            if (differ) {
              if (partiallyFinished) {
                const currentIterable = [];
                for (let i = 0, ilen = viewContainerRef.length; i < ilen; i++) {
                  const viewRef = <EmbeddedViewRef<C>>viewContainerRef.get(i);
                  currentIterable[i] = viewRef.context.$implicit;
                }
                differ.diff(currentIterable);
              }
              changes = differ.diff(iterable);
            }
            return {
              changes,
              iterable,
              strategy,
            };
          } catch {
            throw new Error(
              `Error trying to diff '${iterable}'. Only arrays and iterables are allowed`,
            );
          }
        }),
        // Cancel old renders
        switchMap(({ changes, iterable, strategy }) => {
          if (!changes) {
            return of([]);
          }
          const values = iterable || [];
          // TODO: we might want to treat other iterables in a more performant way than Array.from()
          const items = Array.isArray(values) ? values : Array.from(iterable);
          const listChanges = listViewHandler.getListChanges(changes, items);
          changesArr = listChanges[0];
          const insertedOrRemoved = listChanges[1];
          let changeFailed = false;
          const applyChanges$ = getObservablesFromChangesArray(
            changesArr,
            strategy,
            items.length,
            () => (changeFailed = true),
          );
          partiallyFinished = true;
          notifyParent = insertedOrRemoved && parent;
          return combineLatest(
            applyChanges$.length > 0 ? applyChanges$ : [of(null)],
          ).pipe(
            // If a change failed, the views may not match the differ anymore.
            // Keep the flag so the next diff starts from the rendered views.
            tap(() => (partiallyFinished = changeFailed)),
            notifyAllParentsIfNeeded(
              injectingViewCdRef,
              strategy,
              () => notifyParent,
              ngZone,
            ),
            // the parent's change detection may fail after a change did
            handleError(() => changeFailed),
            map(() => iterable),
          );
        }),
        handleError(),
      );
  }

  /**
   * @internal
   *
   * returns an array of streams which process all of the view updates needed to reflect the latest diff to the
   * viewContainer.
   * I
   *
   * A change that throws is reported to the error handler and does not
   * cancel the other changes of the same render.
   *
   * @param changes
   * @param strategy
   * @param count
   * @param onChangeError
   */
  function getObservablesFromChangesArray(
    changes: RxListTemplateChange<T>[],
    strategy: RxStrategyCredentials,
    count: number,
    onChangeError: () => void,
  ): Observable<RxListTemplateChangeType | null>[] {
    return changes.length > 0
      ? changes.map((change) => {
          const payload = change[1];
          return onStrategy(
            change[0],
            strategy,
            (type) => {
              switch (type) {
                case RxListTemplateChangeType.insert:
                  listViewHandler.insertView(payload[0], payload[1], count);
                  break;
                case RxListTemplateChangeType.move:
                  listViewHandler.moveView(
                    payload[2],
                    payload[0],
                    payload[1],
                    count,
                  );
                  break;
                case RxListTemplateChangeType.remove:
                  listViewHandler.removeView(payload[1]);
                  break;
                case RxListTemplateChangeType.update:
                  listViewHandler.updateView(payload[0], payload[1], count);
                  break;
                case RxListTemplateChangeType.context:
                  listViewHandler.updateUnchangedContext(
                    payload[0],
                    payload[1],
                    count,
                  );
                  break;
              }
            },
            { ngZone },
          ).pipe(
            catchError((err) => {
              onChangeError();
              errorHandler.handleError(err);
              return of(null);
            }),
          );
        })
      : [of(null)];
  }
}
