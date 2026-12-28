import {
  ChangeDetectionStrategy,
  Component,
  ErrorHandler,
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRxRenderStrategies } from '@rx-angular/cdk/render-strategies';
import { BehaviorSubject, config } from 'rxjs';
import { RxLet } from '../let.directive';

const renderError = new Error('render error');

@Component({
  selector: 'rx-let-render-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span *rxLet="value$; let value">{{ label(value) }}</span>`,
  imports: [RxLet],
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

describe('rxLet render errors', () => {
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
    const text = () => fixture.nativeElement.textContent;
    fixture.detectChanges();
    await vi.waitFor(() => expect(text()).toBe('a$'));

    fixture.componentInstance.value$.next('b');
    await vi.waitFor(() => expect(handleError).toHaveBeenCalledTimes(1));
    expect(handleError).toHaveBeenCalledWith(renderError);

    fixture.componentInstance.value$.next('c');
    await vi.waitFor(() => expect(text()).toBe('c$'));

    fixture.componentInstance.value$.next('d');
    await vi.waitFor(() => expect(text()).toBe('d$'));

    expect(handleError).toHaveBeenCalledTimes(1);
    expect(unhandledErrors).toEqual([]);
  });
});
