import { provideLocationMocks } from '@angular/common/testing';
import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, RouterPreloader, Routes } from '@angular/router';
import { provideSpeculativeLinkConfig } from './config';
import { withSpeculativeLinkPreloading } from './provide';
import { SpeculativeLink } from './speculative-link.directive';
import { SpeculativeLinkObserver } from './speculative-link-observer.service';

@Component({ template: '' })
class Page {}

/** The router requires a component on leaf routes. Mutates, because tests compare route identity. */
function withPages(routes: Routes): Routes {
  for (const route of routes) {
    if (route.children) withPages(route.children);
    else if (!route.loadChildren && !route.loadComponent && !route.redirectTo)
      route.component ??= Page;
  }
  return routes;
}

let observerCallback: IntersectionObserverCallback;

class FakeIntersectionObserver {
  constructor(cb: IntersectionObserverCallback) {
    observerCallback = cb;
  }
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

function setVisible(element: Element, isIntersecting: boolean) {
  setAllVisible([element], isIntersecting);
}

/** One observer callback for several links, like a list that scrolls into view. */
function setAllVisible(elements: Element[], isIntersecting: boolean) {
  observerCallback(
    elements.map(
      (target) => ({ target, isIntersecting }) as IntersectionObserverEntry,
    ),
    {} as IntersectionObserver,
  );
}

@Component({
  imports: [SpeculativeLink],
  template: `<a [speculativeLink]="link()">link</a>`,
})
class Host {
  readonly link = signal('/event/1');
}

@Component({
  imports: [SpeculativeLink],
  template: `
    @for (id of [1, 2, 3]; track id) {
      <a [speculativeLink]="'/event/' + id">link</a>
    }
  `,
})
class HostList {}

function setup(routes: Routes, extraProviders: unknown[] = []) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(withPages(routes), withSpeculativeLinkPreloading()),
      ...(extraProviders as []),
    ],
  });
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const anchor: HTMLAnchorElement = fixture.nativeElement.querySelector('a');
  const directive =
    fixture.debugElement.children[0]?.injector.get(SpeculativeLink);
  return { fixture, anchor, directive };
}

describe('SpeculativeLink', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('runs preResolve only when the link enters the viewport, once', async () => {
    const preResolve = vi.fn();
    const { anchor } = setup([{ path: 'event/:id', data: { preResolve } }]);

    await vi.runAllTimersAsync();
    expect(preResolve).not.toHaveBeenCalled();

    setVisible(anchor, true);
    await vi.runAllTimersAsync();
    expect(preResolve).toHaveBeenCalledTimes(1);
    expect(preResolve).toHaveBeenCalledWith(
      expect.objectContaining({ params: { id: '1' } }),
    );

    setVisible(anchor, false);
    setVisible(anchor, true);
    await vi.runAllTimersAsync();
    expect(preResolve).toHaveBeenCalledTimes(1);
  });

  it('runs preResolve once for the new URL when the input changes', async () => {
    const preResolve = vi.fn();
    const { fixture, anchor } = setup([
      { path: 'event/:id', data: { preResolve } },
    ]);
    setVisible(anchor, true);
    await vi.runAllTimersAsync();

    fixture.componentInstance.link.set('/event/2');
    fixture.detectChanges();
    await vi.runAllTimersAsync();

    expect(preResolve.mock.calls.map(([arg]) => arg.params)).toEqual([
      { id: '1' },
      { id: '2' },
    ]);
  });

  it('cancels preResolve when the link leaves the viewport before it runs', async () => {
    const preResolve = vi.fn();
    const { anchor } = setup([{ path: 'event/:id', data: { preResolve } }]);

    setVisible(anchor, true);
    setVisible(anchor, false);
    await vi.runAllTimersAsync();

    expect(preResolve).not.toHaveBeenCalled();
  });

  it('keeps preResolve scheduled with cancelOnViewportExit: false', async () => {
    const preResolve = vi.fn();
    const { anchor } = setup(
      [{ path: 'event/:id', data: { preResolve } }],
      [provideSpeculativeLinkConfig({ cancelOnViewportExit: false })],
    );

    setVisible(anchor, true);
    setVisible(anchor, false);
    await vi.runAllTimersAsync();

    expect(preResolve).toHaveBeenCalledTimes(1);
  });

  it('cancels preResolve when the link is destroyed', async () => {
    const preResolve = vi.fn();
    const { fixture, anchor } = setup(
      [{ path: 'event/:id', data: { preResolve } }],
      [provideSpeculativeLinkConfig({ cancelOnViewportExit: false })],
    );

    setVisible(anchor, true);
    fixture.destroy();
    await vi.runAllTimersAsync();

    expect(preResolve).not.toHaveBeenCalled();
  });

  it('skips routes with preload: false and when shouldSpeculate says no', async () => {
    const skipped = vi.fn();
    const blocked = vi.fn();
    const first = setup([
      { path: 'event/:id', data: { preResolve: skipped, preload: false } },
    ]);
    setVisible(first.anchor, true);
    await vi.runAllTimersAsync();
    expect(skipped).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    const second = setup(
      [{ path: 'event/:id', data: { preResolve: blocked } }],
      [provideSpeculativeLinkConfig({ shouldSpeculate: () => false })],
    );
    setVisible(second.anchor, true);
    await vi.runAllTimersAsync();
    expect(blocked).not.toHaveBeenCalled();
  });

  it('preloads the lazy route of a visible link', async () => {
    const loadChildren = vi.fn(() => withPages([{ path: ':id' }]));
    const { anchor } = setup([{ path: 'event', loadChildren }]);

    await vi.runAllTimersAsync();
    expect(loadChildren).not.toHaveBeenCalled();

    setVisible(anchor, true);
    await vi.runAllTimersAsync();
    expect(loadChildren).toHaveBeenCalledTimes(1);
  });

  it('runs one preload pass for links that enter the viewport together', async () => {
    const loadChildren = vi.fn(() => withPages([{ path: ':id' }]));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [{ path: 'event', loadChildren }],
          withSpeculativeLinkPreloading(),
        ),
      ],
    });
    const preload = vi.spyOn(TestBed.inject(RouterPreloader), 'preload');
    const fixture = TestBed.createComponent(HostList);
    fixture.detectChanges();

    setAllVisible([...fixture.nativeElement.querySelectorAll('a')], true);
    await vi.runAllTimersAsync();

    expect(preload).toHaveBeenCalledTimes(1);
    expect(loadChildren).toHaveBeenCalledTimes(1);
  });

  it('does nothing on the server', () => {
    const { directive } = setup(
      [{ path: 'event/:id', data: { preResolve: vi.fn() } }],
      [{ provide: PLATFORM_ID, useValue: 'server' }],
    );

    expect(directive.urlTree()).toBeNull();
    expect(TestBed.inject(SpeculativeLinkObserver).observer).toBeNull();
  });

  it('parses absolute links with the Location mock of Angular', () => {
    const { fixture, directive } = setup([], [provideLocationMocks()]);
    fixture.componentInstance.link.set(`${location.origin}/a/b?x=1#top`);
    fixture.detectChanges();

    expect(directive.urlTree()?.toString()).toBe('/a/b?x=1#top');
  });

  it.each([
    ['/docs/http-client', '/docs/http-client'],
    [`${location.origin}/a/b?x=1#top`, '/a/b?x=1#top'],
    ['https://other.example/a', null],
    ['//other.example/a', null],
    ['mailto:someone@example.com', null],
    ['tel:123', null],
  ])('parses %s', (link, expected) => {
    const { fixture, directive } = setup([]);
    fixture.componentInstance.link.set(link);
    fixture.detectChanges();

    expect(directive.urlTree()?.toString() ?? null).toBe(expected);
  });
});
