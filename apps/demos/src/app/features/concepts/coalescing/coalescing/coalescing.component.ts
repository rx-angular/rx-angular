import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
  viewChildren,
} from '@angular/core';
import { Subject } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import {
  CoalescingLaneComponent,
  CoalescingWindow,
} from './coalescing-lane.component';

const WINDOWS: { id: CoalescingWindow; hint: string }[] = [
  {
    id: 'interval(0)',
    hint: 'The window closes with the next macrotask, a few milliseconds later.',
  },
  {
    id: 'animationFrames()',
    hint: 'The window closes with the next animation frame, before the browser paints.',
  },
  {
    id: 'interval(500)',
    hint: 'The window stays open for 500 ms. Click twice quickly: both bursts end up in one run.',
  },
];

// Shown on the page via <rxa-code>. Flush-left so it renders cleanly.
const coalescingCode = (window: CoalescingWindow) => {
  const creator =
    window === 'animationFrames()' ? 'animationFrames' : 'interval';
  return `import { ${creator}, Subject } from 'rxjs';
import { coalesceWith } from '@rx-angular/cdk/coalescing';

const values$ = new Subject<number>();

// Runs 3 times: for 1, for 2 and for 3.
values$.subscribe(render);

// Runs once, for 3, when the window closes.
values$.pipe(coalesceWith(${window})).subscribe(render);

// A shared scope: one window for both. Only the subscription
// whose window closes last emits: B runs once, for 3, A stays silent.
const scope = {};
values$.pipe(coalesceWith(${window}, scope)).subscribe(renderA);
values$.pipe(coalesceWith(${window}, scope)).subscribe(renderB);

values$.next(1);
values$.next(2);
values$.next(3);`;
};

@Component({
  selector: 'rxa-demo-basics',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DocsLinkComponent, CodeHighlightComponent, CoalescingLaneComponent],
  template: `
    <rxa-docs-link
      docs="packages/cdk/legacy/coalescing"
      source="apps/demos/src/app/features/concepts/coalescing"
    />

    <h2>coalesceWith: one value per window</h2>
    <p class="text-muted">
      Both lanes subscribe to the same Subject and call
      <code>detectChanges()</code> for every value they get, as components did
      in Zone.js apps. Emit a burst of synchronous values: the plain
      subscription runs once per value, <code>coalesceWith</code> runs once,
      with the last value, when its window closes.
    </p>

    <div class="card p-3 mb-3">
      <div class="toolbar">
        <div class="rxa-demo-controls">
          <span class="rxa-demo-label" id="coalescing-window-label"
            >Window</span
          >
          <div
            class="btn-group"
            role="group"
            aria-labelledby="coalescing-window-label"
          >
            @for (option of windows; track option.id) {
              <button
                class="btn btn-sm"
                [class.btn-secondary]="window() === option.id"
                [class.btn-outline-secondary]="window() !== option.id"
                [attr.aria-pressed]="window() === option.id"
                (click)="setWindow(option.id)"
              >
                <code>{{ option.id }}</code>
              </button>
            }
          </div>
        </div>
        <p class="hint">{{ hint() }}</p>
        <div class="rxa-demo-controls">
          <button class="btn btn-primary" (click)="burst(values$, 3)">
            Emit 1, 2, 3
          </button>
          <button class="btn btn-outline-primary" (click)="burst(values$, 100)">
            Emit 1 to 100
          </button>
          <button class="btn btn-outline-secondary" (click)="clear()">
            Clear runs
          </button>
        </div>
      </div>

      <div class="lanes">
        <rxa-coalescing-lane
          title="Without coalescing"
          [source]="values$"
          [window]="null"
        />
        <rxa-coalescing-lane
          title="With coalesceWith"
          [source]="values$"
          [window]="window()"
        />
      </div>
    </div>

    <div class="card p-3 mb-3">
      <h3 class="rxa-demo-section-title">Share a window with scope</h3>
      <p class="text-muted small">
        Each subscription has its own window by default, so both run once. Pass
        the same <code>scope</code> object to both and they share one window:
        only the subscription whose window closes last emits.
      </p>
      <div class="toolbar">
        <label class="check">
          <input
            type="checkbox"
            [checked]="shareScope()"
            (change)="toggleScope()"
          />
          <span>Pass one shared <code>scope</code> object</span>
        </label>
        <div class="rxa-demo-controls">
          <button class="btn btn-primary" (click)="burst(scoped$, 3)">
            Emit 1, 2, 3
          </button>
          <button class="btn btn-outline-secondary" (click)="clear()">
            Clear runs
          </button>
        </div>
      </div>
      <div class="lanes">
        <rxa-coalescing-lane
          title="Subscription A"
          [source]="scoped$"
          [window]="window()"
          [scope]="scope()"
        />
        <rxa-coalescing-lane
          title="Subscription B"
          [source]="scoped$"
          [window]="window()"
          [scope]="scope()"
        />
      </div>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="coalescing.ts" [code]="code()" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .toolbar {
        display: grid;
        gap: 0.75rem;
        margin-bottom: 1rem;
      }
      .btn code {
        color: inherit;
        background: none;
        padding: 0;
      }
      .hint {
        margin: 0;
        font-size: 0.875rem;
        color: var(--rxa-text-muted);
      }
      .lanes {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
        gap: 0.75rem;
      }
      .check {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.4rem;
        min-height: 24px;
        font-size: 0.9rem;
      }
      .check input {
        width: 1rem;
        height: 1rem;
      }
    `,
  ],
})
export class CoalescingComponent {
  private readonly lanes = viewChildren(CoalescingLaneComponent);

  protected readonly windows = WINDOWS;
  protected readonly values$ = new Subject<number>();
  protected readonly scoped$ = new Subject<number>();
  protected readonly window = signal<CoalescingWindow>('interval(0)');
  protected readonly shareScope = signal(false);
  /** A new object each time sharing is turned on, undefined when it is off. */
  protected readonly scope = computed(() =>
    this.shareScope() ? {} : undefined,
  );
  protected readonly hint = computed(
    () => WINDOWS.find((option) => option.id === this.window())?.hint ?? '',
  );
  protected readonly code = computed(() => coalescingCode(this.window()));

  /** Emits 1 to count synchronously, in one task. */
  protected burst(subject: Subject<number>, count: number): void {
    for (let value = 1; value <= count; value++) {
      subject.next(value);
    }
  }

  protected setWindow(window: CoalescingWindow): void {
    this.window.set(window);
  }

  protected toggleScope(): void {
    this.shareScope.update((share) => !share);
  }

  protected clear(): void {
    this.lanes().forEach((lane) => lane.clear());
  }
}
