import { PendingTasks } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PLATFORM } from '@rx-angular/cdk/ssr';
import { provideChunkedHydration } from '@rx-angular/template/hydrate';
import { SimpleHost } from './test-utils/host-components';
import {
  emitIntersection,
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
