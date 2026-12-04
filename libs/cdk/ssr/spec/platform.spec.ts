import { APP_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PLATFORM } from '../src/lib/platform';

/** What the server leaves in the page for the application to pick up. */
function transferState(id: string): HTMLScriptElement {
  const script = document.createElement('script');
  script.id = id;
  script.type = 'application/json';
  script.textContent = '{}';
  return document.body.appendChild(script);
}

describe('PLATFORM', () => {
  let state: HTMLScriptElement | undefined;

  afterEach(() => {
    state?.remove();
    state = undefined;
  });

  it('is the browser in a page the client rendered', () => {
    expect(TestBed.inject(PLATFORM)).toEqual({
      isServer: false,
      isBrowser: true,
      isServerRendered: false,
    });
  });

  it('is server-rendered when the page carries the state of the server', () => {
    // `ng` in an application. The test bed gives every test an id of its own.
    state = transferState(`${TestBed.inject(APP_ID)}-state`);

    expect(TestBed.inject(PLATFORM).isServerRendered).toBe(true);
  });

  it('finds the state of an application with an id of its own', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: APP_ID, useValue: 'shop' }],
    });
    state = transferState('shop-state');

    expect(TestBed.inject(PLATFORM).isServerRendered).toBe(true);
  });

  it('does not take the state of another application for its own', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: APP_ID, useValue: 'shop' }],
    });
    state = transferState('ng-state');

    expect(TestBed.inject(PLATFORM).isServerRendered).toBe(false);
  });
});
