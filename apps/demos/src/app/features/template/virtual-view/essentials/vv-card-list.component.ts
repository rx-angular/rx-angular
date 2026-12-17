import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  Injectable,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  provideVirtualViewConfig,
  RxVirtualView,
  RxVirtualViewContent,
  RxVirtualViewObserver,
  RxVirtualViewPlaceholder,
} from '@rx-angular/template/virtual-view';

/**
 * A simulated hydration: `hydrated` stands in for
 * `HydrationTracker.isFullyHydrated`, and `enableAfterHydration` is read when
 * a list is created, as the config is.
 */
@Injectable()
export class HydrationSimulation {
  readonly hydrated = signal(false);
  readonly enableAfterHydration = signal(true);
}

export interface ViewCounts {
  content: number;
  placeholder: number;
}

interface Card {
  id: number;
  title: string;
  bars: number[];
  /** Cards differ in height, so a placeholder's size matters. */
  height: number;
}

const TITLES = [
  'Revenue',
  'Signups',
  'Latency',
  'Errors',
  'Sessions',
  'Orders',
  'Refunds',
  'Uptime',
  'Churn',
  'Queue depth',
];

/** Deterministic pseudo-random bars, so every card looks different. */
function bars(seed: number): number[] {
  let x = seed * 9301 + 49297;
  return Array.from({ length: 18 }, () => {
    x = (x * 9301 + 49297) % 233280;
    return 15 + Math.round((x / 233280) * 85);
  });
}

export const CARDS: Card[] = Array.from({ length: 60 }, (_, i) => ({
  id: i + 1,
  title: `${TITLES[i % TITLES.length]} · ${String(i + 1).padStart(2, '0')}`,
  bars: bars(i + 1),
  height: [120, 180, 150, 210, 135, 165, 195][i % 7],
}));

/**
 * The cards in a scroll box that observes them. It reports how many cards
 * show their content and how many their placeholder, counted in the DOM.
 */
@Component({
  selector: 'rxa-vv-card-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RxVirtualViewObserver,
    RxVirtualView,
    RxVirtualViewContent,
    RxVirtualViewPlaceholder,
  ],
  providers: [
    provideVirtualViewConfig(() => {
      const simulation = inject(HydrationSimulation, { optional: true });
      return simulation
        ? {
            enabled: simulation.hydrated,
            enableAfterHydration: simulation.enableAfterHydration(),
          }
        : {};
    }),
  ],
  template: `
    <div class="box" rxVirtualViewObserver #box>
      @for (card of cards; track card.id) {
        <div
          class="slot"
          rxVirtualView
          [keepLastKnownSize]="keepLastKnownSize()"
        >
          <article
            *rxVirtualViewContent
            class="widget vv-content"
            [style.height.px]="card.height"
          >
            <header>
              <span>{{ card.title }}</span>
              <span class="badge">content</span>
            </header>
            <div class="chart" aria-hidden="true">
              @for (bar of card.bars; track $index) {
                <span [style.height.%]="bar"></span>
              }
            </div>
          </article>
          <div
            *rxVirtualViewPlaceholder
            class="widget placeholder vv-placeholder"
            aria-hidden="true"
          >
            <header>
              <span>{{ card.title }}</span>
              <span class="badge muted">placeholder</span>
            </header>
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .box {
        height: 340px;
        overflow-y: auto;
        padding: 0.5rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-2);
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
        align-content: start;
        align-items: start;
        gap: 0.5rem;
      }
      .slot {
        min-width: 0;
        /* with keepLastKnownSize the host gets the measured min-height, and
           the placeholder stretches to fill it */
        display: flex;
        flex-direction: column;
      }
      .widget {
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        padding: 0.6rem 0.75rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface);
      }
      header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.5rem;
        font-size: 0.8rem;
        font-weight: 600;
        color: var(--rxa-text);
      }
      .badge {
        padding: 0.05rem 0.45rem;
        border-radius: var(--rxa-radius-pill);
        background: var(--rxa-success-bg);
        color: var(--rxa-success);
        font-size: 0.65rem;
        font-weight: 600;
      }
      .badge.muted {
        background: var(--rxa-surface-3);
        color: var(--rxa-text-muted);
      }
      .chart {
        flex: 1;
        display: flex;
        align-items: flex-end;
        gap: 3px;
      }
      .chart span {
        flex: 1;
        border-radius: 2px 2px 0 0;
        background: var(--rxa-brand);
        opacity: 0.75;
      }
      .placeholder {
        flex: 1;
        min-height: 60px;
        border-style: dashed;
        background: transparent;
        color: var(--rxa-text-muted);
      }
      .placeholder header {
        color: var(--rxa-text-muted);
        font-weight: 500;
      }
    `,
  ],
})
export class VvCardListComponent {
  readonly keepLastKnownSize = input(true);
  readonly counts = output<ViewCounts>();

  protected readonly cards = CARDS;

  private readonly observer = viewChild.required(RxVirtualViewObserver);
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const box = this.box().nativeElement;
      let last = '';
      const count = () => {
        const counts: ViewCounts = {
          content: box.querySelectorAll('.vv-content').length,
          placeholder: box.querySelectorAll('.vv-placeholder').length,
        };
        const key = `${counts.content}/${counts.placeholder}`;
        if (key !== last) {
          last = key;
          this.counts.emit(counts);
        }
      };
      const mutations = new MutationObserver(count);
      mutations.observe(box, { childList: true, subtree: true });
      count();
      destroyRef.onDestroy(() => mutations.disconnect());
    });
  }

  hideAll(): void {
    this.observer().hideAll();
  }

  showAllVisible(): void {
    this.observer().showAllVisible();
  }
}
