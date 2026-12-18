import {
  ChangeDetectionStrategy,
  Component,
  ErrorHandler,
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRxRenderStrategies } from '@rx-angular/cdk/render-strategies';
import { BehaviorSubject, config } from 'rxjs';
import { RxPush } from '../push.pipe';

const renderError = new Error('render error');
const renderErrorText = 'render error as text';

@Component({
  selector: 'rx-push-render-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // a single push pipe: a second one on the same component shares the
  // coalescing scope and would render on its behalf
  template: `{{ label(value$ | push) }}`,
  imports: [RxPush],
})
class RenderErrorComponent {
  value$ = new BehaviorSubject('a');

  label(value: string): string {
    if (value === 'b') {
      throw renderError;
    }
    if (value === 'text') {
      throw renderErrorText;
    }
    return `${value}$`;
  }
}

describe('RxPush render errors', () => {
  let fixture: ComponentFixture<RenderErrorComponent>;
  let handleError: ReturnType<typeof vi.fn>;
  let unhandledErrors: unknown[];
  let onUnhandledError: typeof config.onUnhandledError;

  beforeEach(() => {
    onUnhandledError = config.onUnhandledError;
    unhandledErrors = [];
    config.onUnhandledError = (e) => unhandledErrors.push(e);
    handleError = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRxRenderStrategies({ primaryStrategy: 'normal' }),
        { provide: ErrorHandler, useValue: { handleError } },
      ],
    });
    fixture = TestBed.createComponent(RenderErrorComponent);
  });

  afterEach(() => {
    config.onUnhandledError = onUnhandledError;
  });

  it('should report a render error and render the next value', async () => {
    const text = () => fixture.nativeElement.textContent.trim();
    fixture.detectChanges();
    expect(text()).toBe('a$');

    fixture.componentInstance.value$.next('b');
    await vi.waitFor(() => expect(handleError).toHaveBeenCalledTimes(1));
    expect(handleError).toHaveBeenCalledWith(renderError);
    expect(text()).toBe('a$');

    fixture.componentInstance.value$.next('c');
    await vi.waitFor(() => expect(text()).toBe('c$'));

    fixture.componentInstance.value$.next('d');
    await vi.waitFor(() => expect(text()).toBe('d$'));

    expect(handleError).toHaveBeenCalledTimes(1);
    expect(unhandledErrors).toEqual([]);
  });

  it('should report a thrown value that is not an Error as it was thrown', async () => {
    fixture.detectChanges();

    fixture.componentInstance.value$.next('text');
    await vi.waitFor(() => expect(handleError).toHaveBeenCalledTimes(1));

    expect(handleError).toHaveBeenCalledWith(renderErrorText);
    expect(unhandledErrors).toEqual([]);
  });
});
