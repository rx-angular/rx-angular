import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import { RemountDirective } from '../../../../shared/remount/remount.directive';
import {
  CARDS,
  HydrationSimulation,
  ViewCounts,
  VvCardListComponent,
} from './vv-card-list.component';

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const BASICS_CODE = `<div class="box" rxVirtualViewObserver>
  @for (card of cards; track card.id) {
    <!-- keepLastKnownSize: keep the measured min-height while the placeholder shows -->
    <div rxVirtualView [keepLastKnownSize]="true">
      <!-- rendered while the card is in view -->
      <app-chart-card *rxVirtualViewContent [card]="card" />
      <!-- rendered while it is not -->
      <div *rxVirtualViewPlaceholder class="skeleton"></div>
      <!-- or size the placeholder yourself:
           style="height: var(--rx-vw-h, 120px)" -->
    </div>
  }
</div>`;

const hydrationCode = (enableAfterHydration: boolean) => `// app.config.ts
provideVirtualViewConfig(() => {
  const hydrationTracker = inject(HydrationTracker);
  return {
    // false on the server and while hydrating: every view renders its content
    enabled: hydrationTracker.isFullyHydrated,
    // once hydrated: virtualize (true) or keep the hydrated content (false)
    enableAfterHydration: ${enableAfterHydration},
  };
});`;

/**
 * rxVirtualView in a scroll box of cards. With `?scenario=hydration` (as on
 * the hydration how-to) it simulates an SSR page being hydrated instead.
 */
@Component({
  selector: 'rxa-virtual-view-essentials',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [HydrationSimulation],
  imports: [
    RemountDirective,
    DocsLinkComponent,
    CodeHighlightComponent,
    VvCardListComponent,
  ],
  template: `
    <rxa-docs-link
      [docs]="
        hydration
          ? 'packages/template/how-to/virtual-view-with-hydration'
          : 'packages/template/reference/rx-virtual-view'
      "
      source="apps/demos/src/app/features/template/virtual-view/essentials"
    />

    @if (hydration) {
      <h2>rxVirtualView: enabled and enableAfterHydration</h2>
      <p class="text-muted">
        A simulated SSR page. While it hydrates, <code>enabled</code> is
        <code>false</code>, so every card renders its content, just as the
        server did. Finish the hydration and see what
        <code>enableAfterHydration</code> does next.
      </p>
    } @else {
      <h2>rxVirtualView: content, placeholders and the observer</h2>
      <p class="text-muted">
        {{ total }} dashboard cards of different heights in a scroll box. Each
        card renders its chart only while it is in view, and a light placeholder
        while it is not. <code>keepLastKnownSize</code> keeps each card at its
        measured height while its placeholder shows. Scroll the box and watch
        the badges and counts.
      </p>
    }

    <div class="card p-3 mb-3">
      <div class="controls">
        @if (hydration) {
          <div class="group">
            <span class="caption"><code>enableAfterHydration</code></span>
            <div class="btn-group" role="group">
              @for (option of [true, false]; track option) {
                <button
                  class="btn btn-sm"
                  [class.btn-secondary]="
                    simulation.enableAfterHydration() === option
                  "
                  [class.btn-outline-secondary]="
                    simulation.enableAfterHydration() !== option
                  "
                  (click)="setEnableAfterHydration(option)"
                >
                  {{ option }}
                </button>
              }
            </div>
          </div>
          <div class="group">
            <span class="caption">
              <code>enabled: {{ simulation.hydrated() }}</code>
            </span>
            <div class="buttons">
              <button
                class="btn btn-sm btn-primary"
                [disabled]="simulation.hydrated()"
                (click)="simulation.hydrated.set(true)"
              >
                Finish hydration
              </button>
              <button class="btn btn-sm btn-link" (click)="startOver()">
                Start over
              </button>
            </div>
          </div>
        } @else {
          <label class="check">
            <input
              type="checkbox"
              [checked]="keepLastKnownSize()"
              (change)="keepLastKnownSize.set(!keepLastKnownSize())"
            />
            <code>keepLastKnownSize</code>
          </label>
          <div class="buttons">
            <button class="btn btn-sm btn-outline-primary" (click)="hideAll()">
              hideAll()
            </button>
            <button
              class="btn btn-sm btn-outline-primary"
              (click)="showAllVisible()"
            >
              showAllVisible()
            </button>
          </div>
        }
        <div class="counts">
          <span class="count content">
            <strong>{{ counts().content }}</strong> content
          </span>
          <span class="count">
            <strong>{{ counts().placeholder }}</strong> placeholders
          </span>
          <span class="text-muted">of {{ total }}</span>
        </div>
      </div>

      <p class="hint text-muted" [innerHTML]="hint()"></p>

      <ng-container *rxaRemount="run()">
        <rxa-vv-card-list
          [keepLastKnownSize]="keepLastKnownSize()"
          (counts)="counts.set($event)"
        />
      </ng-container>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      @if (hydration) {
        <rxa-code title="app.config.ts" [code]="hydrationCode()" />
      } @else {
        <rxa-code
          title="dashboard.component.html"
          lang="angular-html"
          [code]="basicsCode"
        />
      }
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .controls {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: 0.75rem 1.25rem;
      }
      .group {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
      }
      .caption {
        font-size: 0.75rem;
        color: var(--rxa-text-muted);
      }
      .buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
      .check {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        margin: 0;
      }
      .counts {
        display: flex;
        align-items: baseline;
        gap: 0.75rem;
        margin-left: auto;
        font-size: 0.85rem;
      }
      .count strong {
        font-variant-numeric: tabular-nums;
      }
      .count.content strong {
        color: var(--rxa-success);
      }
      .hint {
        margin: 0.75rem 0;
        font-size: 0.85rem;
        min-height: 1.3em;
      }
    `,
  ],
})
export class VirtualViewEssentialsComponent {
  protected readonly hydration =
    inject(ActivatedRoute).snapshot.queryParamMap.get('scenario') ===
    'hydration';
  protected readonly simulation = inject(HydrationSimulation);

  protected readonly total = CARDS.length;
  protected readonly basicsCode = BASICS_CODE;
  protected readonly hydrationCode = computed(() =>
    hydrationCode(this.simulation.enableAfterHydration()),
  );

  protected readonly keepLastKnownSize = signal(true);
  protected readonly counts = signal<ViewCounts>({
    content: 0,
    placeholder: 0,
  });
  protected readonly run = signal(0);
  protected readonly hidden = signal(false);

  private readonly list = viewChild.required(VvCardListComponent);

  constructor() {
    // Outside the hydration scenario the views are enabled from the start.
    this.simulation.hydrated.set(!this.hydration);
  }

  /** Static HTML: plain text with code names marked up in <code>. */
  protected hint(): string {
    if (!this.hydration) {
      if (!this.keepLastKnownSize()) {
        return '<code>keepLastKnownSize</code> is off: a card that leaves the view shrinks to its 60px placeholder, so the rows below move up while you scroll.';
      }
      return this.hidden()
        ? '<code>hideAll()</code> shows every placeholder, as when a modal covers the page. <code>showAllVisible()</code> brings the visible cards back.'
        : 'Only the cards in view, plus a 100px <code>scrollMargin</code>, render their chart. The rest are placeholders that keep their size.';
    }
    if (!this.simulation.hydrated()) {
      return 'Hydrating: every card shows its content, like the server-rendered HTML.';
    }
    return this.simulation.enableAfterHydration()
      ? 'Hydrated with <code>enableAfterHydration: true</code>. Cards out of view swap to placeholders; scroll to see them come back.'
      : 'Hydrated with <code>enableAfterHydration: false</code>. The hydrated content stays, and no card is ever swapped for a placeholder.';
  }

  protected hideAll(): void {
    this.hidden.set(true);
    this.list().hideAll();
  }

  protected showAllVisible(): void {
    this.hidden.set(false);
    this.list().showAllVisible();
  }

  protected setEnableAfterHydration(value: boolean): void {
    this.simulation.enableAfterHydration.set(value);
    this.startOver();
  }

  protected startOver(): void {
    this.simulation.hydrated.set(false);
    this.run.update((run) => run + 1);
  }
}
