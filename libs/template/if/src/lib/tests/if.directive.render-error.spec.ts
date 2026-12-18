import {
  ChangeDetectionStrategy,
  Component,
  ErrorHandler,
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRxRenderStrategies } from '@rx-angular/cdk/render-strategies';
import { BehaviorSubject, config } from 'rxjs';
import { RxIf } from '../if.directive';

const renderError = new Error('render error');

@Component({
  selector: 'rx-if-render-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span *rxIf="value$; let value">{{ label(value) }}</span>`,
  imports: [RxIf],
})
class RenderErrorComponent {
  value$ = new BehaviorSubject('a');

  label(value: string): string {
    if (value === 'b') {
      throw renderError;
    }
    return `${value}$`;
  }
}

describe('rxIf render errors', () => {
  let fixture: ComponentFixture<RenderErrorComponent>;
  let handleError: ReturnType<typeof vi.fn>;
  let unhandledErrors: unknown[];
  let onUnhandledError: typeof config.onUnhandledError;

  beforeEach(() => {
    onUnhandledError = config.onUnhandledError;
    unhandledErrors = [];
    config.onUnhandledError = (e) => unhandledErrors.push(e);
    // the template manager logs the value of the failed render as extra context
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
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
    vi.restoreAllMocks();
  });

  it('should report a render error to the ErrorHandler and render the next value', async () => {
    const text = () => fixture.nativeElement.textContent;
    fixture.detectChanges();
    await vi.waitFor(() => expect(text()).toBe('a$'));

    fixture.componentInstance.value$.next('b');
    await vi.waitFor(() => expect(handleError).toHaveBeenCalledTimes(1));
    expect(handleError).toHaveBeenCalledWith(renderError);

    fixture.componentInstance.value$.next('c');
    await vi.waitFor(() => expect(text()).toBe('c$'));

    expect(handleError).toHaveBeenCalledTimes(1);
    expect(unhandledErrors).toEqual([]);
  });
});
