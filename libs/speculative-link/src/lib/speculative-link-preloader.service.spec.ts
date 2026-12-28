import { TestBed } from '@angular/core/testing';
import { Route } from '@angular/router';
import { of, throwError } from 'rxjs';
import { provideSpeculativeLinkConfig } from './config';
import { SpeculativeLinkPreloader } from './speculative-link-preloader.service';
import { SpeculativeLinkRegistry } from './speculative-link-registry.service';

function setup(providers: unknown[] = []) {
  TestBed.configureTestingModule({
    providers: [
      // Every route has a visible link.
      {
        provide: SpeculativeLinkRegistry,
        useValue: { shouldPrefetch: () => true },
      },
      ...(providers as []),
    ],
  });
  return TestBed.inject(SpeculativeLinkPreloader);
}

describe('SpeculativeLinkPreloader', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads a route once', () => {
    const preloader = setup();
    const route: Route = { path: 'a' };
    const load = vi.fn(() => of(null));

    preloader.preload(route, load).subscribe();
    preloader.preload(route, load).subscribe();

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('swallows a failed load and retries the route', () => {
    const preloader = setup();
    const route: Route = { path: 'a' };
    const load = vi
      .fn()
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockReturnValue(of(null));
    const error = vi.fn();

    preloader.preload(route, load).subscribe({ error });
    preloader.preload(route, load).subscribe({ error });

    expect(error).not.toHaveBeenCalled();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it.each([
    [{ saveData: true }, 0],
    [{ effectiveType: 'slow-2g' }, 0],
    [{ effectiveType: '2g' }, 0],
    [{ effectiveType: '4g', saveData: false }, 1],
    [undefined, 1],
  ])(
    'by default, with connection %o, loads %i time(s)',
    (connection, times) => {
      vi.stubGlobal('navigator', { connection });
      const load = vi.fn(() => of(null));

      setup().preload({ path: 'a' }, load).subscribe();

      expect(load).toHaveBeenCalledTimes(times);
    },
  );

  it('skips routes with preload: false and when shouldSpeculate says no', () => {
    const load = vi.fn(() => of(null));

    setup()
      .preload({ path: 'a', data: { preload: false } }, load)
      .subscribe();
    TestBed.resetTestingModule();
    setup([provideSpeculativeLinkConfig({ shouldSpeculate: () => false })])
      .preload({ path: 'a' }, load)
      .subscribe();

    expect(load).not.toHaveBeenCalled();
  });
});
