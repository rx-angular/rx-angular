import { AsyncPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { RxStrategyNames } from '@rx-angular/cdk/render-strategies';
import { rxEffects } from '@rx-angular/state/effects';
import { RxPush } from '@rx-angular/template/push';
import { BehaviorSubject, EMPTY, interval, Observable, Subject } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const PUSH_CODE = `@Component({
  selector: 'rxa-push-value',
  imports: [RxPush],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`
    {{ value$() | push: { strategy: strategy(), renderCallback: rendered() } }}
  \`,
})
export class PushValueComponent {
  readonly value$ = input.required<Observable<number>>();
  readonly strategy = input<RxStrategyNames<string>>('normal');
  readonly rendered = input<Subject<number>>();
}

// The parent binds the same Observable twice:
// <rxa-async-value [value$]="value$" />   → {{ value$() | async }}
// <rxa-push-value [value$]="value$" [strategy]="strategy()" [rendered]="rendered" />`;

const STRATEGIES: { name: RxStrategyNames<string>; hint: string }[] = [
  { name: 'immediate', hint: 'Renders as soon as possible.' },
  {
    name: 'userBlocking',
    hint: 'High priority, still within the frame budget.',
  },
  { name: 'normal', hint: 'The default.' },
  { name: 'low', hint: 'Yields to more urgent work.' },
  { name: 'idle', hint: 'Waits until the browser is idle.' },
  { name: 'native', hint: 'Only calls markForCheck(), like the async pipe.' },
];

/** Renders an Observable with Angular's AsyncPipe. */
@Component({
  selector: 'rxa-async-value',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AsyncPipe],
  template: `{{ value$() | async }}`,
})
export class AsyncValueComponent {
  readonly value$ = input.required<Observable<number>>();
}

/**
 * Renders an Observable with the push pipe. OnPush and with stable inputs, so
 * the only thing that re-renders it is the strategy the push pipe scheduled.
 */
@Component({
  selector: 'rxa-push-value',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RxPush],
  template: `{{
    value$() | push: { strategy: strategy(), renderCallback: rendered() }
  }}`,
})
export class PushValueComponent {
  readonly value$ = input.required<Observable<number>>();
  readonly strategy = input<RxStrategyNames<string>>('normal');
  readonly rendered = input<Subject<number>>();
}

@Component({
  selector: 'rxa-push-essentials',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AsyncValueComponent,
    PushValueComponent,
    DocsLinkComponent,
    CodeHighlightComponent,
  ],
  template: `
    <rxa-docs-link
      docs="packages/template/legacy/push-pipe"
      source="apps/demos/src/app/features/template/push/essentials"
    />

    <h2>Push pipe: strategies and coalescing</h2>
    <p class="intro text-muted">
      The same Observable, bound once with <code>| async</code> and once with
      <code>| push</code>. Both work without Zone.js (this app is zoneless).
      What <code>push</code> adds is per-binding scheduling: it renders its
      component through the render strategy you pick, and coalesces bursts.
    </p>

    <div class="card p-3 mb-3">
      <div class="actions">
        <button class="btn btn-primary btn-sm" (click)="emit(1)">
          Emit one value
        </button>
        <button class="btn btn-outline-primary btn-sm" (click)="emit(100)">
          Emit 100 at once
        </button>
        <label class="toggle">
          <input
            type="checkbox"
            [checked]="live()"
            (change)="live.set($any($event.target).checked)"
          />
          Tick every 500 ms
        </label>
      </div>

      <div class="strategies" role="group" aria-label="Render strategy">
        <span class="label">Strategy</span>
        @for (s of strategies; track s.name) {
          <button
            class="btn btn-sm"
            [class.btn-secondary]="strategy() === s.name"
            [class.btn-outline-secondary]="strategy() !== s.name"
            [attr.aria-pressed]="strategy() === s.name"
            [title]="s.hint"
            (click)="strategy.set(s.name)"
          >
            {{ s.name }}
          </button>
        }
      </div>
      <p class="hint text-muted">
        <code>{{ strategy() }}</code
        >: {{ strategyHint() }}
      </p>

      <div class="panels">
        <section class="panel">
          <code class="panel__label">value$ | async</code>
          <rxa-async-value class="panel__value" [value$]="value$" />
          <p class="panel__note text-muted">
            Marks the component dirty on every value; Angular renders it on its
            next tick.
          </p>
        </section>
        <section class="panel panel--push">
          <code class="panel__label">value$ | push: '{{ strategy() }}'</code>
          <rxa-push-value
            class="panel__value"
            [value$]="value$"
            [strategy]="strategy()"
            [rendered]="rendered"
          />
          <p class="panel__note text-muted">
            @if (emitted()) {
              <code>renderCallback</code> fired
              <strong>{{ renders() }}×</strong> for
              <strong>{{ emitted() }}</strong> emitted
              {{ emitted() === 1 ? 'value' : 'values' }}.
              @if (latency() !== null) {
                Last render: <strong>{{ latency() }} ms</strong> after the
                emission.
              }
            } @else {
              Renders through the picked strategy. Emit 100 values at once:
              <code>renderCallback</code> counts how often it renders.
            }
          </p>
        </section>
      </div>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="push-value.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .intro code {
        white-space: nowrap;
      }
      .actions,
      .strategies {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
      }
      .toggle {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        margin: 0 0 0 0.25rem;
        font-size: 0.875rem;
        cursor: pointer;
      }
      .toggle input {
        accent-color: var(--rxa-brand);
        width: 1rem;
        height: 1rem;
      }
      .strategies {
        margin-top: 0.75rem;
        gap: 0.35rem;
      }
      .label {
        font-size: 0.75rem;
        color: var(--rxa-text-muted);
        margin-right: 0.25rem;
      }
      .hint {
        margin: 0.4rem 0 0;
        font-size: 0.8rem;
      }
      .panels {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 0.75rem;
        margin-top: 0.75rem;
      }
      .panel {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        padding: 0.75rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-2);
        min-width: 0;
      }
      .panel--push {
        border-color: var(--rxa-accent);
      }
      .panel__label {
        align-self: flex-start;
        font-size: 0.8rem;
      }
      .panel__value {
        display: block;
        font-family: var(--rxa-mono);
        font-size: 2rem;
        font-weight: 700;
        line-height: 1.2;
        font-variant-numeric: tabular-nums;
        color: var(--rxa-text);
      }
      .panel__note {
        margin: 0;
        font-size: 0.8rem;
      }
      .panel__note strong {
        color: var(--rxa-text);
        font-variant-numeric: tabular-nums;
      }
    `,
  ],
})
export class PushEssentialsComponent {
  protected readonly exampleCode = PUSH_CODE;
  protected readonly strategies = STRATEGIES;

  private readonly source = new BehaviorSubject<number>(1);
  protected readonly value$: Observable<number> = this.source.asObservable();

  protected readonly strategy = signal<RxStrategyNames<string>>('normal');
  protected readonly strategyHint = computed(() => {
    const s = STRATEGIES.find((x) => x.name === this.strategy());
    return s?.hint ?? '';
  });
  protected readonly live = signal(false);

  protected readonly rendered = new Subject<number>();
  protected readonly renders = signal(0);
  protected readonly emitted = signal(0);
  protected readonly latency = signal<number | null>(null);
  private lastEmittedAt = 0;

  constructor() {
    rxEffects(({ register }) => {
      register(this.rendered, () => {
        this.renders.update((n) => n + 1);
        this.latency.set(
          Math.round((performance.now() - this.lastEmittedAt) * 10) / 10,
        );
      });
      register(
        toObservable(this.live).pipe(
          switchMap((live) => (live ? interval(500) : EMPTY)),
        ),
        () => this.emit(1),
      );
    });
  }

  protected emit(times: number): void {
    for (let i = 0; i < times; i++) {
      this.lastEmittedAt = performance.now();
      this.source.next(this.source.value + 1);
    }
    this.emitted.update((n) => n + times);
  }
}
