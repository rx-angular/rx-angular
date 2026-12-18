import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ErrorHandler,
  inject,
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { config } from 'rxjs';
import { RxVirtualView } from '../virtual-view.directive';
import { RxVirtualViewContent } from '../virtual-view-content.directive';
import { RxVirtualViewObserver } from '../virtual-view-observer.directive';
import { RxVirtualViewPlaceholder } from '../virtual-view-placeholder.directive';
import {
  emitIntersection,
  installObserverMocks,
} from './test-utils/observer-mocks';
import { configureBrowser } from './test-utils/testbed';

const renderError = new Error('render error');

/** Fails while its host is created, if the test host says so. */
@Directive({ selector: '[rxFailOnCreate]' })
class FailOnCreate {
  constructor() {
    if (inject(RenderErrorHost).failContentCreation) {
      throw renderError;
    }
  }
}

@Component({
  selector: 'rx-vv-render-error-host',
  imports: [
    RxVirtualViewObserver,
    RxVirtualView,
    RxVirtualViewContent,
    RxVirtualViewPlaceholder,
    FailOnCreate,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div rxVirtualViewObserver [root]="null">
      <div rxVirtualView class="widget" [cacheEnabled]="cacheEnabled">
        <div *rxVirtualViewContent rxFailOnCreate>{{ content() }}</div>
        <div *rxVirtualViewPlaceholder>{{ placeholder() }}</div>
      </div>
    </div>
  `,
})
class RenderErrorHost {
  cacheEnabled = true;
  failContentCreation = false;
  failContent = false;
  failPlaceholder = false;

  content(): string {
    if (this.failContent) {
      throw renderError;
    }
    return 'content';
  }

  placeholder(): string {
    if (this.failPlaceholder) {
      throw renderError;
    }
    return 'placeholder';
  }
}

/**
 * A content or placeholder template that throws while it renders. The virtual
 * view schedules both on concurrent strategies, which hand the error to the
 * view's rendering stream.
 */
describe('RxVirtualView render errors', () => {
  let restoreObservers: () => void;
  let fixture: ComponentFixture<RenderErrorHost>;
  let host: RenderErrorHost;
  let widget: HTMLElement;
  let handleError: ReturnType<typeof vi.fn>;
  let unhandledErrors: unknown[];
  let onUnhandledError: typeof config.onUnhandledError;

  const text = () => widget.textContent?.trim();
  const show = (visible: boolean) => emitIntersection(widget, visible);
  const start = () => {
    fixture.detectChanges();
    widget = fixture.nativeElement.querySelector('.widget');
  };

  beforeEach(() => {
    restoreObservers = installObserverMocks();
    onUnhandledError = config.onUnhandledError;
    unhandledErrors = [];
    config.onUnhandledError = (e) => unhandledErrors.push(e);
    handleError = vi.fn();
    configureBrowser({
      host: RenderErrorHost,
      config: { contentStrategy: 'normal', placeholderStrategy: 'low' },
      extraProviders: [{ provide: ErrorHandler, useValue: { handleError } }],
    });
    fixture = TestBed.createComponent(RenderErrorHost);
    host = fixture.componentInstance;
  });

  afterEach(() => {
    config.onUnhandledError = onUnhandledError;
    restoreObservers();
  });

  it('should report a placeholder that throws and keep switching', async () => {
    start();
    host.failPlaceholder = true;
    show(false);
    await vi.waitFor(() => expect(handleError).toHaveBeenCalledTimes(1));
    expect(handleError).toHaveBeenCalledWith(renderError);

    host.failPlaceholder = false;
    show(true);
    await vi.waitFor(() => expect(text()).toBe('content'));
    show(false);
    await vi.waitFor(() => expect(text()).toBe('placeholder'));

    expect(handleError).toHaveBeenCalledTimes(1);
    expect(unhandledErrors).toEqual([]);
  });

  it('should report a content that throws while it is created and keep switching', async () => {
    // Without the cache, the content is created again each time it is shown.
    // The first creation succeeds: Angular renders nothing for a template
    // whose very first creation threw, whoever creates it afterwards.
    host.cacheEnabled = false;
    start();
    show(true);
    await vi.waitFor(() => expect(text()).toBe('content'));
    show(false);
    await vi.waitFor(() => expect(text()).toBe('placeholder'));

    host.failContentCreation = true;
    show(true);
    await vi.waitFor(() => expect(handleError).toHaveBeenCalledTimes(1));
    expect(handleError).toHaveBeenCalledWith(renderError);

    host.failContentCreation = false;
    show(false);
    await vi.waitFor(() => expect(text()).toBe('placeholder'));
    show(true);
    await vi.waitFor(() => expect(text()).toBe('content'));

    expect(handleError).toHaveBeenCalledTimes(1);
    expect(unhandledErrors).toEqual([]);
  });

  it('should report a content that throws while it is checked and keep switching', async () => {
    start();
    host.failContent = true;
    show(true);
    await vi.waitFor(() => expect(handleError).toHaveBeenCalledTimes(1));
    expect(handleError).toHaveBeenCalledWith(renderError);

    host.failContent = false;
    show(false);
    await vi.waitFor(() => expect(text()).toBe('placeholder'));
    show(true);
    await vi.waitFor(() => expect(text()).toBe('content'));

    expect(handleError).toHaveBeenCalledTimes(1);
    expect(unhandledErrors).toEqual([]);
  });

  it('should show the placeholder while the content that leaves still throws', async () => {
    start();
    host.failContent = true;
    show(true);
    await vi.waitFor(() => expect(handleError).toHaveBeenCalledTimes(1));

    // the content is checked once more when it is taken out
    show(false);
    await vi.waitFor(() => expect(text()).toBe('placeholder'));
    expect(handleError).toHaveBeenCalledTimes(2);
    expect(handleError).toHaveBeenLastCalledWith(renderError);

    host.failContent = false;
    show(true);
    await vi.waitFor(() => expect(text()).toBe('content'));
    expect(handleError).toHaveBeenCalledTimes(2);
    expect(unhandledErrors).toEqual([]);
  });

  it('should show the content while the placeholder that leaves still throws', async () => {
    start();
    show(false);
    await vi.waitFor(() => expect(text()).toBe('placeholder'));

    host.failPlaceholder = true;
    show(true);
    await vi.waitFor(() => expect(text()).toBe('content'));
    expect(handleError).toHaveBeenCalledTimes(1);
    expect(handleError).toHaveBeenCalledWith(renderError);
    expect(unhandledErrors).toEqual([]);
  });
});
