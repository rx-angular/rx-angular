import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';
import { CheckTracker } from '../shared/check-tracker';
import {
  SignalLevelComponent,
  ValueLevelComponent,
} from './passing-values.levels';

const DEPTHS = [3, 5, 7];

// Shown on the page via <rxa-code>. Flush-left so it renders cleanly.
const passingValuesCode = (
  depth: number,
) => `// Passes the number: each level gets a new input, so each level is checked.
@Component({
  selector: 'app-value-level',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`
    @if (level() < depth()) {
      <app-value-level
        [level]="level() + 1"
        [depth]="depth()"
        [value]="value()"
      />
    } @else {
      {{ value() }}
    }
  \`,
})
export class ValueLevelComponent {
  readonly level = input.required<number>();
  readonly depth = input.required<number>();
  readonly value = input.required<number>();
}

// Passes the signal: the input never changes, only the last level reads it.
@Component({
  selector: 'app-signal-level',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`
    @if (level() < depth()) {
      <app-signal-level
        [level]="level() + 1"
        [depth]="depth()"
        [value]="value()"
      />
    } @else {
      {{ value()() }}
    }
  \`,
})
export class SignalLevelComponent {
  readonly level = input.required<number>();
  readonly depth = input.required<number>();
  readonly value = input.required<Signal<number>>();
}

@Component({
  imports: [ValueLevelComponent, SignalLevelComponent],
  template: \`
    <app-value-level [level]="1" [depth]="${depth}" [value]="count()" />
    <app-signal-level [level]="1" [depth]="${depth}" [value]="count" />
    <button (click)="count.set(count() + 1)">Add 1</button>
  \`,
})
export class PageComponent {
  readonly count = signal(0);
}`;

@Component({
  selector: 'rxa-passing-values',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CheckTracker],
  imports: [
    DocsLinkComponent,
    CodeHighlightComponent,
    ValueLevelComponent,
    SignalLevelComponent,
  ],
  template: `
    <rxa-docs-link
      docs="concepts/change-detection"
      source="apps/demos/src/app/features/concepts/passing-values"
    />

    <h2>Passing values: a value or a signal</h2>
    <p class="text-muted">
      The same count travels down a chain of OnPush components, twice. On the
      left each level passes the number on as an input, so a new number reaches
      every level and every level is checked. On the right each level passes the
      signal itself: the input never changes, and only the last level, the one
      that reads it, is checked.
    </p>

    <div class="card p-3 mb-3">
      <div class="toolbar">
        <button class="btn btn-primary" (click)="increment()">Add 1</button>
        <div class="rxa-demo-controls">
          <span class="rxa-demo-label" id="pv-depth-label">Levels</span>
          <div class="btn-group" role="group" aria-labelledby="pv-depth-label">
            @for (option of depths; track option) {
              <button
                class="btn btn-sm"
                [class.btn-secondary]="depth() === option"
                [class.btn-outline-secondary]="depth() !== option"
                [attr.aria-pressed]="depth() === option"
                (click)="setDepth(option)"
              >
                {{ option }}
              </button>
            }
          </div>
        </div>
        <button class="btn btn-outline-secondary" (click)="reset()">
          Reset counters
        </button>
      </div>

      <div class="rxa-demo-columns">
        <section aria-labelledby="pv-value-title">
          <h3 class="column-title" id="pv-value-title">
            Pass the value: <code>[value]="count()"</code>
          </h3>
          <p class="summary" aria-live="polite">
            {{ summary('value') }}
          </p>
          <rxa-pv-value-level [level]="1" [depth]="depth()" [value]="count()" />
        </section>
        <section aria-labelledby="pv-signal-title">
          <h3 class="column-title" id="pv-signal-title">
            Pass the signal: <code>[value]="count"</code>
          </h3>
          <p class="summary" aria-live="polite">
            {{ summary('signal') }}
          </p>
          <rxa-pv-signal-level [level]="1" [depth]="depth()" [value]="count" />
        </section>
      </div>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="levels.component.ts" [code]="code()" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem 1.25rem;
        margin-bottom: 1rem;
      }
      .column-title {
        margin: 0 0 0.25rem;
        font-size: 1rem;
        font-weight: 600;
      }
      .summary {
        margin: 0 0 0.6rem;
        font-size: 0.875rem;
        color: var(--rxa-text-muted);
        min-height: 1.3rem;
      }
    `,
  ],
})
export class PassingValuesComponent {
  private readonly tracker = inject(CheckTracker);

  protected readonly depths = DEPTHS;
  protected readonly depth = signal(5);
  protected readonly count = signal(0);
  protected readonly code = computed(() => passingValuesCode(this.depth()));

  constructor() {
    this.tracker.settle();
  }

  protected summary(group: 'value' | 'signal'): string {
    const checks = this.tracker.lastAction()[group];
    if (checks === undefined) {
      return 'Click "Add 1" to see which levels are checked.';
    }
    return `The last click checked ${checks} of ${this.depth()} levels.`;
  }

  protected increment(): void {
    this.tracker.startAction();
    this.count.update((count) => count + 1);
  }

  protected setDepth(depth: number): void {
    this.depth.set(depth);
    this.tracker.settle();
  }

  protected reset(): void {
    this.tracker.reset();
  }
}
