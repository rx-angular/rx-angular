import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ErrorHandler,
  inject,
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRxRenderStrategies } from '@rx-angular/cdk/render-strategies';
import { BehaviorSubject, config } from 'rxjs';
import { RxFor } from '../for.directive';
import { provideExperimentalRxForReconciliation } from '../provide-experimental-reconciler';
import { provideLegacyRxForReconciliation } from '../provide-legacy-reconciler';

const renderError = new Error('render error');

/** Fails while its host is created, once, if the component says so. */
@Directive({ selector: '[rxFailOnCreate]' })
class FailOnCreate {
  constructor() {
    const component = inject(RenderErrorComponent);
    if (component.failNextCreation) {
      component.failNextCreation = false;
      throw renderError;
    }
  }
}

@Component({
  selector: 'rx-for-render-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span *rxFor="let item of items$" rxFailOnCreate
    >{{ show(item) }};</span
  >`,
  imports: [RxFor, FailOnCreate],
})
class RenderErrorComponent {
  items$ = new BehaviorSubject<number[]>([1]);
  failNextCreation = false;

  show(item: number): number {
    // item 2 throws only while the list has 4 items
    if (item === 2 && this.items$.value.length === 4) {
      throw renderError;
    }
    return item;
  }
}

describe('rxFor render errors', () => {
  describe.each([
    ['legacy', provideLegacyRxForReconciliation],
    ['new', provideExperimentalRxForReconciliation],
  ])('reconciler: %s', (reconciler, provideReconciler) => {
    let fixture: ComponentFixture<RenderErrorComponent>;
    let handleError: ReturnType<typeof vi.fn>;
    let unhandledErrors: unknown[];
    let onUnhandledError: typeof config.onUnhandledError;
    let consoleError: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      onUnhandledError = config.onUnhandledError;
      unhandledErrors = [];
      config.onUnhandledError = (e) => unhandledErrors.push(e);
      // the legacy reconciler logs the failed change type as extra context
      consoleError = vi
        .spyOn(console, 'error')
        .mockImplementation(() => undefined);
      handleError = vi.fn();
      TestBed.configureTestingModule({
        providers: [
          provideReconciler(),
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

    it('should report a render error and render the next value', async () => {
      const text = () => fixture.nativeElement.textContent;
      fixture.detectChanges();
      await vi.waitFor(() => expect(text()).toBe('1;'));

      fixture.componentInstance.items$.next([1, 2, 3, 4]);
      // the failing item does not cancel the other items of that render
      await vi.waitFor(() => expect(text()).toBe('1;3;4;'));
      expect(handleError).toHaveBeenCalledTimes(1);
      expect(handleError).toHaveBeenCalledWith(renderError);

      fixture.componentInstance.items$.next([1, 2, 3, 4, 5]);
      await vi.waitFor(() => expect(text()).toBe('1;2;3;4;5;'));

      fixture.componentInstance.items$.next([1, 3, 5]);
      await vi.waitFor(() => expect(text()).toBe('1;3;5;'));

      expect(handleError).toHaveBeenCalledTimes(1);
      expect(unhandledErrors).toEqual([]);
      if (reconciler === 'new') {
        // the error handler is the only place the error is reported to
        expect(consoleError).not.toHaveBeenCalled();
      }
    });

    it('should render the full list after an item could not be created', async () => {
      const text = () => fixture.nativeElement.textContent;
      fixture.detectChanges();
      await vi.waitFor(() => expect(text()).toBe('1;'));

      // The view of item 2 is never inserted, so the rendered views and the
      // list are out of step. Item 3 cannot be inserted behind the gap either.
      fixture.componentInstance.failNextCreation = true;
      fixture.componentInstance.items$.next([1, 2, 3]);
      await vi.waitFor(() =>
        expect(handleError).toHaveBeenCalledWith(renderError),
      );
      expect(text()).toBe('1;');

      // the next render starts from the views that are there
      fixture.componentInstance.items$.next([1, 2, 3, 5, 6]);
      await vi.waitFor(() => expect(text()).toBe('1;2;3;5;6;'));

      fixture.componentInstance.items$.next([6, 3, 1]);
      await vi.waitFor(() => expect(text()).toBe('6;3;1;'));
      expect(unhandledErrors).toEqual([]);
    });
  });
});
