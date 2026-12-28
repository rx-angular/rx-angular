import { RxStrategyProvider } from '@rx-angular/cdk/render-strategies';
import { MonoTypeOperatorFunction, Observable, Subscription } from 'rxjs';
import { tap } from 'rxjs/operators';
import { reconcile } from '../src/lib/list-reconciliation';
import {
  RxDefaultListViewContext,
  RxListViewComputedContext,
} from '../src/lib/list-view-context';
import { RxLiveCollection } from '../src/lib/rx-live-collection';

type Ctx = RxDefaultListViewContext<unknown>;

interface FakeView {
  context: Ctx;
  detectChanges: ReturnType<typeof vi.fn<() => void>>;
  destroy: ReturnType<typeof vi.fn<() => void>>;
}

class FakeViewContainer {
  views: FakeView[] = [];
  removed = 0;
  get length() {
    return this.views.length;
  }
  get(i: number) {
    return this.views[i];
  }
  insert(view: FakeView, i: number) {
    this.views.splice(i, 0, view);
    return view;
  }
  detach(i: number) {
    return this.views.splice(i, 1)[0];
  }
  remove(i: number) {
    this.removed++;
    this.views.splice(i, 1)[0].destroy();
  }
  createEmbeddedView(_: unknown, context: Ctx, { index }: { index: number }) {
    const view = fakeView(context);
    this.views.splice(index, 0, view);
    return view;
  }
}

function fakeView(context: Ctx): FakeView {
  return { context, detectChanges: vi.fn(), destroy: vi.fn() };
}

/** a strategy running its work synchronously, or deferred until `run` is called */
function strategyProvider(deferred = false) {
  const pending: (() => void)[] = [];
  let tasks = 0;
  const behavior =
    ({ work }: { work: () => void }): MonoTypeOperatorFunction<unknown> =>
    (o$) =>
      deferred
        ? new Observable((subscriber) => {
            const task = () => {
              tasks++;
              work();
              subscriber.next(undefined);
              subscriber.complete();
            };
            pending.push(task);
            return () => {
              const i = pending.indexOf(task);
              if (i > -1) pending.splice(i, 1);
            };
          })
        : o$.pipe(tap(() => (tasks++, work())));
  return {
    provider: {
      strategies: { test: { name: 'test', work: () => void 0, behavior } },
    } as unknown as RxStrategyProvider,
    tasks: () => tasks,
    runOne: () => pending.shift()?.(),
  };
}

function setup(
  items: unknown[],
  deferred = false,
  errorHandler?: { handleError: (e: unknown) => void },
) {
  const vcr = new FakeViewContainer();
  vcr.views = items.map((item, index) =>
    fakeView(
      new RxDefaultListViewContext(item, { index, count: items.length }),
    ),
  );
  const strategies = strategyProvider(deferred);
  const live = new RxLiveCollection<unknown>(
    vcr as any,
    {} as any,
    strategies.provider,
    (item, ctx) => new RxDefaultListViewContext(item, ctx),
    (item, view, ctx: RxListViewComputedContext) => {
      view.context.updateContext(ctx);
      view.context.$implicit = item;
    },
    errorHandler,
  );
  let subscription: Subscription | undefined;
  let last: unknown[] | undefined;
  let emissions = 0;
  const render = (next: unknown[], indexIndependent = true) => {
    live.reset();
    reconcile(live, next, (_, v: any) => v?.id ?? v, indexIndependent);
    live.updateIndexes(next !== last);
    last = next;
    subscription = live.flushQueue('test').subscribe(() => emissions++);
  };
  return {
    vcr,
    live,
    strategies,
    render,
    emissions: () => emissions,
    cancel: () => subscription?.unsubscribe(),
    rendered: () => vcr.views.map((v) => v.context.$implicit),
    contexts: () => vcr.views.map((v) => v.context._peek()),
    detectChanges: () =>
      vcr.views.reduce((sum, v) => sum + v.detectChanges.mock.calls.length, 0),
  };
}

const range = (n: number, offset = 0) =>
  Array.from({ length: n }, (_, i) => ({ id: i + offset }));

describe('RxLiveCollection', () => {
  it('should render duplicated values correctly', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let seed = 3;
    const rnd = (n: number) =>
      Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
    for (let run = 0; run < 2000; run++) {
      const prev = Array.from({ length: rnd(7) }, () => rnd(4));
      const next = Array.from({ length: rnd(7) }, () => rnd(4));
      const { render, rendered, contexts } = setup(prev);
      render(next);
      expect(rendered()).toEqual(next);
      expect(contexts()).toEqual(
        next.map((_, index) => ({ index, count: next.length })),
      );
    }
    warn.mockRestore();
  });

  it('should only schedule work for the swapped views', () => {
    const items = range(100);
    const next = items.slice();
    [next[10], next[90]] = [next[90], next[10]];
    const { render, rendered, contexts, strategies } = setup(items);
    render(next);
    expect(rendered()).toEqual(next);
    expect(contexts()[90]).toEqual({ index: 90, count: 100 });
    // detach + attach for both views, no work for the other 98
    expect(strategies.tasks()).toBe(4);
  });

  it('should not run change detection for index changes the template does not read', () => {
    const items = range(100);
    const { render, rendered, contexts, strategies, detectChanges } =
      setup(items);
    render([{ id: -1 }, ...items]);
    expect(rendered()[0]).toEqual({ id: -1 });
    expect(contexts()).toEqual(
      Array.from({ length: 101 }, (_, index) => ({ index, count: 101 })),
    );
    // only the created view
    expect(strategies.tasks()).toBe(1);
    expect(detectChanges()).toBe(1);
  });

  it('should run change detection for index changes the template reads', () => {
    const items = range(100);
    const { vcr, render, strategies, detectChanges } = setup(items);
    vcr.views.forEach((v) => v.context.index);
    render([{ id: -1 }, ...items]);
    expect(strategies.tasks()).toBe(101);
    expect(detectChanges()).toBe(101);
  });

  it('should run change detection for count changes the template reads', () => {
    const items = range(10);
    const { vcr, render, detectChanges } = setup(items);
    expect(vcr.views[3].context.last).toBe(false);
    render([...items, { id: 10 }]);
    // the created view + the view that read `last`
    expect(detectChanges()).toBe(2);
    expect(vcr.views[3].detectChanges).toHaveBeenCalledTimes(1);
  });

  it('should run change detection for changed values', () => {
    const items = range(10);
    const next = items.slice();
    next[4] = { id: 4 };
    const { vcr, render, rendered, strategies } = setup(items);
    render(next);
    expect(rendered()[4]).toBe(next[4]);
    expect(strategies.tasks()).toBe(1);
    expect(vcr.views[4].detectChanges).toHaveBeenCalledTimes(1);
  });

  it('should remove views by index', () => {
    const items = range(10);
    const { vcr, render } = setup(items);
    const views = vcr.views.slice();
    render(items.filter((_, i) => i % 2 === 0));
    expect(vcr.removed).toBe(5);
    expect(views.filter((v) => v.destroy.mock.calls.length === 1).length).toBe(
      5,
    );
  });

  it('should only visit views with new values when nothing moved', () => {
    const items = range(100);
    const next = items.slice();
    next[50] = { id: 50 };
    const { vcr, render, strategies } = setup(items);
    vcr.views.forEach((v) => v.context.index);
    // the collection knows the count only after a render
    render(items);
    expect(strategies.tasks()).toBe(0);
    const peeks = vcr.views.map((v) => vi.spyOn(v.context, '_peek'));
    render(next);
    expect(strategies.tasks()).toBe(1);
    expect(vcr.views[50].context.$implicit).toBe(next[50]);
    expect(peeks.filter((peek) => peek.mock.calls.length > 0).length).toBe(1);
    expect(peeks[50]).toHaveBeenCalled();
  });

  it('should render the views that read the collection whenever it changes', () => {
    const items = range(10);
    const { vcr, render, strategies } = setup(items);
    render(items);
    const reader = vcr.views[3];
    reader.context._markCollectionRead();

    // a value changes, the number of items doesn't
    let next = items.slice();
    next[7] = { id: 7 };
    render(next);
    expect(strategies.tasks()).toBe(2);
    expect(reader.detectChanges).toHaveBeenCalledTimes(1);
    expect(vcr.views[7].detectChanges).toHaveBeenCalledTimes(1);

    // another collection with the same items
    render(next.slice());
    expect(strategies.tasks()).toBe(3);
    expect(reader.detectChanges).toHaveBeenCalledTimes(2);

    // the same collection again: nothing to do
    next = next.slice();
    render(next);
    render(next);
    expect(reader.detectChanges).toHaveBeenCalledTimes(3);

    // other items swap, the index of the reader doesn't change
    const swapped = next.slice();
    [swapped[0], swapped[9]] = [swapped[9], swapped[0]];
    render(swapped);
    expect(reader.detectChanges).toHaveBeenCalledTimes(4);

    // the same collection, changed in place
    swapped.push({ id: 10 });
    render(swapped);
    expect(reader.detectChanges).toHaveBeenCalledTimes(5);
  });

  it('should emit when there is nothing to render', () => {
    const items = range(3);
    const { render, emissions, strategies } = setup(items);
    render(items);
    render(items);
    expect(strategies.tasks()).toBe(0);
    expect(emissions()).toBe(2);
  });

  it('should render a view again whose render failed', () => {
    const items = range(5);
    const errorHandler = { handleError: vi.fn() };
    const { vcr, render, rendered, contexts } = setup(
      items,
      false,
      errorHandler,
    );
    render(items);
    const error = new Error('render');
    const failing = vcr.views[2];
    failing.detectChanges.mockImplementationOnce(() => {
      throw error;
    });
    const next = items.map((item) => ({ ...item }));
    render(next);
    expect(errorHandler.handleError).toHaveBeenCalledTimes(1);
    expect(errorHandler.handleError).toHaveBeenCalledWith(error);
    // the other views were rendered
    expect(rendered()).toEqual(next);
    expect(failing.detectChanges).toHaveBeenCalledTimes(1);

    // nothing changed for the view, but it wasn't rendered yet
    render(next);
    expect(failing.detectChanges).toHaveBeenCalledTimes(2);
    render(next);
    expect(failing.detectChanges).toHaveBeenCalledTimes(2);
    expect(contexts()).toEqual(
      next.map((_, index) => ({ index, count: next.length })),
    );
  });

  it('should update indices that a cancelled render left behind', () => {
    const items = range(10);
    const next = [{ id: -1 }, ...items];
    const { vcr, render, cancel, strategies, contexts } = setup(items, true);
    vcr.views.forEach((v) => v.context.index);
    render(next);
    // the create task runs, the index updates of the shifted views don't
    strategies.runOne();
    cancel();
    // nothing to reconcile anymore, but the indices are stale
    render(next);
    for (let i = 0; i < 20; i++) strategies.runOne();
    expect(contexts()).toEqual(
      next.map((_, index) => ({ index, count: next.length })),
    );
  });

  it('should destroy views orphaned by a cancelled render', () => {
    const items = range(5);
    const { vcr, render, cancel, strategies, rendered } = setup(items, true);
    const moved = vcr.views[0];
    // first item moves to the end: detach (task 1) + attach (task 2)
    render([...items.slice(1), items[0]]);
    strategies.runOne();
    expect(vcr.views).not.toContain(moved);
    // also the last thing that happens when the list is destroyed in between
    cancel();
    expect(moved.destroy).toHaveBeenCalledTimes(1);
    render(items.slice(1));
    expect(moved.destroy).toHaveBeenCalledTimes(1);
    expect(rendered()).toEqual(items.slice(1));
  });

  it('should report a render and a host update after a cancelled render removed a view', () => {
    const items = range(5);
    const { render, cancel, strategies, live, emissions } = setup(items, true);
    // first item moves to the end: detach (task 1) + attach (task 2)
    render([...items.slice(1), items[0]]);
    strategies.runOne();
    cancel();
    // the remaining views are what the next value asks for: no work left
    render(items.slice(1));
    expect(live.needHostUpdate).toBe(true);
    expect(emissions()).toBe(1);
    // the host got to know
    render(items.slice(1));
    expect(live.needHostUpdate).toBe(false);
  });
});
