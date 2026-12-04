import {
  ChangeDetectionStrategy,
  Component,
  PendingTasks,
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRxRenderStrategies } from '@rx-angular/cdk/render-strategies';
import { PLATFORM } from '@rx-angular/cdk/ssr';
import { provideChunkedHydration } from '@rx-angular/template/hydrate';
import { Observable } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { RxVirtualView } from '../virtual-view.directive';
import { RxVirtualViewContent } from '../virtual-view-content.directive';
import { RxVirtualViewObserver } from '../virtual-view-observer.directive';
import { RxVirtualViewPlaceholder } from '../virtual-view-placeholder.directive';
import { SimpleHost } from './test-utils/host-components';
import {
  emitIntersection,
  emitResize,
  installObserverMocks,
} from './test-utils/observer-mocks';
import {
  configureBrowser,
  configureServer,
  HarnessOptions,
} from './test-utils/testbed';

/**
 * What a page that was rendered on the server looks like to the directive: the
 * host sits in the document while the directive is created, and the server
 * rendered the content into it.
 */
const serverRendered = {
  provide: PLATFORM,
  useValue: { isServer: false, isBrowser: true, isServerRendered: true },
};

function setup(
  config: HarnessOptions['config'],
  options: { provided?: boolean } = {},
): ComponentFixture<SimpleHost> {
  configureBrowser({
    host: SimpleHost,
    config,
    extraProviders: [
      serverRendered,
      (options.provided ?? true) ? provideChunkedHydration() : [],
    ],
  });
  const fixture = TestBed.createComponent(SimpleHost);
  fixture.componentRef.setInput('startWithPlaceholderAsap', true);
  return fixture;
}

const SYNC = { placeholderStrategy: 'sync', contentStrategy: 'sync' };

@Component({
  selector: 'rx-broken-host',
  imports: [
    RxVirtualViewObserver,
    RxVirtualView,
    RxVirtualViewContent,
    RxVirtualViewPlaceholder,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div rxVirtualViewObserver [root]="null">
      <div rxVirtualView class="widget">
        <div *rxVirtualViewContent class="template">{{ fail() }}</div>
        <div *rxVirtualViewPlaceholder class="placeholder">placeholder</div>
      </div>
    </div>
  `,
})
class BrokenHost {
  fail(): never {
    throw new Error('broken content');
  }
}

/**
 * Runs its work the way the concurrent strategies do: in a task of its own,
 * where an error of the work passes the stream by. The scheduler lets such
 * an error go uncaught, which a test run does not survive, so this one keeps
 * it.
 */
function provideTaskStrategy(errors: unknown[]) {
  return provideRxRenderStrategies({
    primaryStrategy: 'task',
    customStrategies: {
      task: {
        name: 'task',
        work: (cdRef) => cdRef.detectChanges(),
        behavior:
          ({ work }) =>
          (o$) =>
            o$.pipe(
              switchMap(
                (value) =>
                  new Observable<typeof value>((subscriber) => {
                    const task = setTimeout(() => {
                      try {
                        work();
                      } catch (error) {
                        errors.push(error);
                        return;
                      }
                      subscriber.next(value);
                    });
                    return () => clearTimeout(task);
                  }),
              ),
            ),
      },
    },
  });
}

/** Counts the pending tasks that are held at the moment. */
function trackHolds(): () => number {
  const pendingTasks = TestBed.inject(PendingTasks);
  const add = pendingTasks.add.bind(pendingTasks);
  let held = 0;
  vi.spyOn(pendingTasks, 'add').mockImplementation(() => {
    const release = add();
    held++;
    return () => {
      held--;
      release();
    };
  });
  return () => held;
}

const query = (fixture: ComponentFixture<unknown>, selector: string) =>
  fixture.nativeElement.querySelector(selector) as HTMLElement | null;

/** Long enough for everything the scheduler has queued to have run. */
const flushed = () => new Promise((resolve) => setTimeout(resolve, 50));

const getsStable = (fixture: ComponentFixture<unknown>) =>
  Promise.race([
    fixture.whenStable().then(() => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 500)),
  ]);

describe('RxVirtualView with provideChunkedHydration', () => {
  let restoreObservers: () => void;

  beforeEach(() => {
    restoreObservers = installObserverMocks();
  });

  afterEach(() => {
    restoreObservers();
  });

  it('starts with the placeholder when the provider is not used', () => {
    const fixture = setup(SYNC, { provided: false });
    fixture.detectChanges();

    expect(query(fixture, '.placeholder')).not.toBeNull();
    expect(query(fixture, '.template')).toBeNull();
  });

  it('renders the content the server sent in place of the placeholder', () => {
    const fixture = setup(SYNC);
    fixture.detectChanges();

    expect(query(fixture, '.template')).not.toBeNull();
    expect(query(fixture, '.placeholder')).toBeNull();
  });

  it('keeps the application unstable until the content is queued and rendered', async () => {
    const fixture = setup({ contentStrategy: 'normal' });
    fixture.detectChanges();
    expect(query(fixture, '.template')).toBeNull();
    expect(query(fixture, '.placeholder')).toBeNull();
    expect(fixture.isStable()).toBe(false);

    await flushed();

    expect(query(fixture, '.template')).not.toBeNull();
    expect(await getsStable(fixture)).toBe(true);
  });

  it('is stable again when it is destroyed before the content rendered', async () => {
    const fixture = setup({ contentStrategy: 'normal' });
    fixture.detectChanges();

    fixture.destroy();

    expect(await getsStable(fixture)).toBe(true);
  });

  it('virtualizes once the content is claimed', () => {
    const fixture = setup(SYNC);
    fixture.detectChanges();

    emitIntersection(query(fixture, '.widget')!, false);
    fixture.detectChanges();

    expect(query(fixture, '.placeholder')).not.toBeNull();
    expect(query(fixture, '.template')).toBeNull();
  });

  it('tracks the size of the content it claimed, without creating it again', () => {
    const fixture = setup({ ...SYNC, keepLastKnownSize: true });
    fixture.componentRef.setInput('keepLastKnownSize', true);
    fixture.detectChanges();
    const widget = query(fixture, '.widget')!;
    const claimed = query(fixture, '.template');

    emitIntersection(widget, true);
    fixture.detectChanges();
    expect(query(fixture, '.template')).toBe(claimed);

    emitResize(widget, { inlineSize: 400, blockSize: 200 });
    emitIntersection(widget, false);
    fixture.detectChanges();

    // The placeholder keeps the place the content took.
    expect(query(fixture, '.placeholder')).not.toBeNull();
    expect(widget.style.minWidth).toBe('400px');
    expect(widget.style.minHeight).toBe('200px');
  });

  it.each([
    ['in the browser', configureBrowser, [serverRendered]],
    ['on the server', configureServer, []],
  ] as const)(
    'gives the task back when the content throws %s',
    async (_, configure, platform) => {
      const errors: unknown[] = [];
      configure({
        host: BrokenHost,
        config: { placeholderStrategy: 'task', contentStrategy: 'task' },
        extraProviders: [
          ...platform,
          provideChunkedHydration(),
          provideTaskStrategy(errors),
        ],
      });
      const held = trackHolds();
      const fixture = TestBed.createComponent(BrokenHost);
      fixture.detectChanges();
      expect(held()).toBe(1);

      await flushed();

      // The error is left to go the way it went before.
      expect(errors).toEqual([new Error('broken content')]);
      expect(held()).toBe(0);
    },
  );

  it('gives the task back when the content strategy does not exist', () => {
    const fixture = setup({ ...SYNC, contentStrategy: 'nope' });
    const held = trackHolds();

    expect(() => fixture.detectChanges()).toThrow();
    expect(held()).toBe(0);
  });

  it('keeps the server unstable until the content is rendered', async () => {
    configureServer({
      host: SimpleHost,
      config: { contentStrategy: 'normal' },
      extraProviders: [provideChunkedHydration()],
    });
    const hold = vi.spyOn(TestBed.inject(PendingTasks), 'add');
    const fixture = TestBed.createComponent(SimpleHost);
    fixture.componentRef.setInput('startWithPlaceholderAsap', true);
    fixture.detectChanges();
    expect(query(fixture, '.template')).toBeNull();
    // The test bed runs with zone.js, which waits for the scheduler by
    // itself. A zoneless server has only this task to wait for.
    expect(hold).toHaveBeenCalledTimes(1);

    // The page is serialized when the application is stable.
    await fixture.whenStable();

    expect(query(fixture, '.template')).not.toBeNull();
    expect(query(fixture, '.placeholder')).toBeNull();
  });

  it('keeps the content when enableAfterHydration is off', () => {
    const fixture = setup({ ...SYNC, enableAfterHydration: false });
    fixture.detectChanges();

    emitIntersection(query(fixture, '.widget')!, false);
    fixture.detectChanges();

    expect(query(fixture, '.template')).not.toBeNull();
    expect(query(fixture, '.placeholder')).toBeNull();
  });
});
