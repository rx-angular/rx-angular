import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  PLATFORM_ID,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import {
  RX_RENDER_STRATEGIES_CONFIG,
  RxStrategyProvider,
} from '@rx-angular/cdk/render-strategies';
import { RxFor } from '@rx-angular/template/for';
import { Subject } from 'rxjs';

/** Blocks long enough that the list below needs many frames to render. */
function blockFor(ms: number) {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    // busy
  }
}

/**
 * Concurrent strategy demo (route `/concurrent`).
 *
 * The app config renders in sync while the page hydrates. This component brings
 * its own `RxStrategyProvider` with the default strategies instead, so `rxFor`
 * renders its rows with the `normal` strategy, spread over many frames, while
 * the page hydrates.
 *
 * The rows are scheduled work Angular does not see. They count as pending tasks
 * of the app, so Angular waits for them before it removes the server-rendered
 * DOM nobody claimed, and each row is hydrated instead of created again.
 */
@Component({
  selector: 'app-concurrent-strategy-demo',
  imports: [RxFor],
  providers: [
    { provide: RX_RENDER_STRATEGIES_CONFIG, useValue: {} },
    RxStrategyProvider,
  ],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="container">
      <h2>RxFor with the normal strategy</h2>
      <ul class="concurrent-list" [attr.data-rendered]="rendered()">
        <li
          *rxFor="
            let row of rows;
            strategy: 'normal';
            renderCallback: renderCallback
          "
          class="concurrent-row"
        >
          Row {{ work(row) }}
        </li>
      </ul>
    </div>
  `,
})
export class ConcurrentStrategyDemoComponent {
  readonly #isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly rows = Array.from({ length: 100 }, (_, i) => i + 1);

  /** Set in the browser once `rxFor` rendered all rows. */
  protected readonly rendered = signal<true | null>(null);
  protected readonly renderCallback = new Subject<number[]>();

  constructor() {
    if (this.#isBrowser) {
      this.renderCallback.subscribe(() => this.rendered.set(true));
    }
  }

  protected work(row: number): number {
    if (this.#isBrowser) {
      blockFor(2);
    }
    return row;
  }
}
