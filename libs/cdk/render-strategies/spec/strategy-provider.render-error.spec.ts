import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ErrorHandler,
  inject,
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { config } from 'rxjs';
import { provideRxRenderStrategies } from '../src/lib/config';
import { RxStrategyProvider } from '../src/lib/strategy-provider.service';

const renderError = new Error('render error');
const renderErrorText = 'render error as text';

@Component({
  selector: 'rx-schedule-cd-render-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ label(value) }}`,
})
class RenderErrorComponent {
  value = 'a';
  private cdRef = inject(ChangeDetectorRef);
  private strategyProvider = inject(RxStrategyProvider);

  set(value: string): void {
    this.value = value;
    this.strategyProvider.scheduleCD(this.cdRef, { strategy: 'normal' });
  }

  setWithoutOptions(value: string): void {
    this.value = value;
    this.strategyProvider.scheduleCD(this.cdRef);
  }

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

describe('RxStrategyProvider#scheduleCD render errors', () => {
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

  it('should report the original error and run the next change detection', async () => {
    const text = () => fixture.nativeElement.textContent;
    fixture.detectChanges();
    expect(text()).toBe('a$');

    fixture.componentInstance.set('b');
    await vi.waitFor(() => expect(handleError).toHaveBeenCalledTimes(1));
    expect(handleError).toHaveBeenCalledWith(renderError);

    fixture.componentInstance.set('c');
    await vi.waitFor(() => expect(text()).toBe('c$'));

    expect(handleError).toHaveBeenCalledTimes(1);
    expect(unhandledErrors).toEqual([]);
  });

  it('should work without options', async () => {
    const text = () => fixture.nativeElement.textContent;
    fixture.detectChanges();

    fixture.componentInstance.setWithoutOptions('c');
    await vi.waitFor(() => expect(text()).toBe('c$'));

    fixture.componentInstance.setWithoutOptions('b');
    await vi.waitFor(() => expect(handleError).toHaveBeenCalledTimes(1));
    expect(handleError).toHaveBeenCalledWith(renderError);
    expect(unhandledErrors).toEqual([]);
  });

  it('should report a thrown value that is not an Error as it was thrown', async () => {
    fixture.detectChanges();

    fixture.componentInstance.set('text');
    await vi.waitFor(() => expect(handleError).toHaveBeenCalledTimes(1));

    expect(handleError).toHaveBeenCalledWith(renderErrorText);
    expect(unhandledErrors).toEqual([]);
  });
});
