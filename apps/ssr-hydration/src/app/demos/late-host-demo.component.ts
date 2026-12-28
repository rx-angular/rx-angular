import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  Injectable,
  PLATFORM_ID,
  signal,
  viewChild,
  ViewContainerRef,
  ViewEncapsulation,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HydrationTracker } from '@rx-angular/cdk/ssr';
import {
  RxVirtualView,
  RxVirtualViewContent,
  RxVirtualViewObserver,
  RxVirtualViewPlaceholder,
} from '@rx-angular/template/virtual-view';
import { delay, filter, take } from 'rxjs';

/** Counts clicks that reached an Angular listener. */
@Injectable({ providedIn: 'root' })
export class LateClicks {
  readonly count = signal(0);
}

/**
 * The late-created list. Each row's content is a plain anchor, so the server
 * DOM inside the host carries no `ngh` attribute.
 */
@Component({
  selector: 'app-late-grid',
  imports: [RxVirtualView, RxVirtualViewContent, RxVirtualViewPlaceholder],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="users-grid late-grid">
      @for (row of rows; track row) {
        <div
          class="late-host"
          rxVirtualView
          [useContainment]="false"
          [attr.data-row]="row"
        >
          <a
            *rxVirtualViewContent
            class="user-card late-link"
            [href]="'/late?navigated=' + row"
            (click)="onClick($event)"
            >Row {{ row }}</a
          >
          <div
            *rxVirtualViewPlaceholder
            class="late-placeholder"
            style="min-height: var(--rx-vw-h, 107px); background: red"
          ></div>
        </div>
      }
    </div>
  `,
})
export class LateGridComponent {
  readonly #clicks = inject(LateClicks);
  protected readonly rows = Array.from({ length: 40 }, (_, i) => i + 1);

  protected onClick(event: Event) {
    event.preventDefault();
    this.#clicks.count.update((count) => count + 1);
  }
}

/**
 * Late-created hosts demo (route `/late`).
 *
 * The server renders the grid straight into a view container. The browser
 * creates the same grid only after `HydrationTracker` reports the page
 * hydrated, the way a widget slot creates widgets once lazy widget types have
 * registered. The grid's server DOM is unclaimed until then, so the tracker
 * gives up on its 10 s safety timeout and virtual views are already enabled
 * when the hosts are created.
 */
@Component({
  selector: 'app-late-host-demo',
  imports: [RxVirtualViewObserver],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="container demo-page">
      <h2>Hosts created after hydration</h2>
      <p class="demo-intro">
        The grid is server-rendered, but the browser creates it only once the
        hydration tracker reports the page hydrated. Clicking a row must run its
        Angular listener instead of following the link.
      </p>
      <p>
        Clicks handled:
        <span data-test="late-clicks">{{ clicks.count() }}</span>
        @if (created()) {
          <span data-test="late-created">(grid created)</span>
        }
      </p>
      <div class="rx-for-section" rxVirtualViewObserver [root]="null">
        <ng-container #slot />
      </div>
    </div>
  `,
})
export class LateHostDemoComponent implements AfterViewInit {
  protected readonly clicks = inject(LateClicks);
  protected readonly created = signal(false);

  private readonly slot = viewChild.required('slot', {
    read: ViewContainerRef,
  });
  readonly #hydrationTracker = inject(HydrationTracker);
  readonly #destroyRef = inject(DestroyRef);
  readonly #isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  ngAfterViewInit() {
    if (!this.#isBrowser) {
      this.#createGrid();
      return;
    }
    this.#hydrationTracker.isFullyHydrated$
      .pipe(
        filter(Boolean),
        take(1),
        delay(250),
        takeUntilDestroyed(this.#destroyRef),
      )
      .subscribe(() => {
        this.#createGrid();
        this.created.set(true);
      });
  }

  #createGrid() {
    this.slot()
      .createComponent(LateGridComponent)
      .changeDetectorRef.detectChanges();
  }
}
