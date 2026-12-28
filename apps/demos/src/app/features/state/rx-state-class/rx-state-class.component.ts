import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { RxState } from '@rx-angular/state';
import { EMPTY, interval } from 'rxjs';
import { filter, switchMap } from 'rxjs/operators';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';

interface TimerState {
  ticks: number;
  step: number;
  running: boolean;
}

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const RX_STATE_CLASS_CODE = `@Component({
  providers: [RxState],
})
export class TimerComponent {
  private readonly state = inject<RxState<TimerState>>(RxState);

  // signal() and computed() for the template
  readonly ticks = this.state.signal('ticks');
  readonly perSecond = this.state.computed((s) => s.step() * 2);

  constructor() {
    this.state.set({ ticks: 0, step: 1, running: true });

    // connect(): every tick adds the step while the timer runs
    this.state.connect(
      'ticks',
      this.state
        .select('running')
        .pipe(switchMap((running) => (running ? interval(500) : EMPTY))),
      (state) => state.ticks + state.step,
    );

    // hold(): a side effect, unsubscribed on destroy
    this.state.hold(
      this.state.select('ticks').pipe(filter((t) => t > 0 && t % 25 === 0)),
      (ticks) => this.log(\`hold(): passed \${ticks} ticks\`),
    );
  }

  toggle() {
    this.state.set('running', (s) => !s.running);
  }

  readOnce() {
    // get(): a snapshot, it doesn't update afterwards
    this.log(\`get('ticks') returned \${this.state.get('ticks')}\`);
  }
}`;

const STEPS = [1, 5, 10];

/** The class API of RxState at work in a small timer. */
@Component({
  selector: 'rxa-rx-state-class-demo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [RxState],
  imports: [DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/state/reference/rx-state-class"
      source="apps/demos/src/app/features/state/rx-state-class"
    />

    <h2>RxState class: connect, set, signal and hold</h2>
    <p class="text-muted">
      A timer kept in an <code>RxState</code> instance provided by the
      component. <code>connect</code> feeds a ticking Observable into the state,
      buttons write with <code>set</code>, the template reads with
      <code>signal</code> and <code>computed</code>, and a side effect runs
      through <code>hold</code>.
    </p>

    <div class="card p-3 mb-3">
      <div class="readout">
        <div class="stat">
          <span class="value">{{ ticks() }}</span>
          <span class="label"><code>signal('ticks')</code></span>
        </div>
        <div class="stat">
          <span class="value">{{ perSecond() }}</span>
          <span class="label"
            ><code>computed((s) =&gt; s.step() * 2)</code>, ticks a second</span
          >
        </div>
        <div class="stat">
          <span class="value status" [class.running]="running()">
            {{ running() ? 'running' : 'paused' }}
          </span>
          <span class="label"><code>signal('running')</code></span>
        </div>
      </div>

      <div class="controls">
        <div class="group">
          <span class="caption"><code>set('running', …)</code></span>
          <button class="btn btn-primary" (click)="toggle()">
            {{ running() ? 'Pause' : 'Resume' }}
          </button>
        </div>
        <div class="group">
          <span class="caption"><code>set(&#123; step &#125;)</code></span>
          <div class="btn-group" role="group" aria-label="Step">
            @for (option of steps; track option) {
              <button
                class="btn"
                [class.btn-secondary]="step() === option"
                [class.btn-outline-secondary]="step() !== option"
                (click)="setStep(option)"
              >
                +{{ option }}
              </button>
            }
          </div>
        </div>
        <div class="group">
          <span class="caption"><code>set(&#123; ticks: 0 &#125;)</code></span>
          <button class="btn btn-outline-primary" (click)="reset()">
            Reset
          </button>
        </div>
        <div class="group">
          <span class="caption"><code>get('ticks')</code></span>
          <button class="btn btn-outline-primary" (click)="readOnce()">
            Read once
          </button>
        </div>
      </div>
    </div>

    <div class="card p-3 mb-3">
      <h3 class="rxa-demo-section-title">Log, newest first</h3>
      @if (log().length) {
        <ol class="log" reversed>
          @for (entry of log(); track entry.id) {
            <li>{{ entry.text }}</li>
          }
        </ol>
      } @else {
        <p class="text-muted mb-0">
          <code>hold</code> logs every 25 ticks; <b>Read once</b> logs what
          <code>get</code> returns.
        </p>
      }
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="timer.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .readout {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
        gap: 0.75rem;
        margin-bottom: 1rem;
      }
      .stat {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        padding: 0.75rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-2);
      }
      .value {
        font-size: clamp(1.25rem, 5vw, 1.75rem);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: var(--rxa-text);
      }
      .status {
        font-size: 1.25rem;
        line-height: 2.2rem;
        color: var(--rxa-text-muted);
      }
      .status.running {
        color: var(--rxa-success);
      }
      .label {
        font-size: 0.8rem;
        color: var(--rxa-text-muted);
      }
      .controls {
        display: flex;
        flex-wrap: wrap;
        gap: 1rem;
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
      .log {
        margin: 0;
        padding-left: 1.5rem;
        max-height: 9rem;
        overflow: auto;
      }
    `,
  ],
})
export class RxStateClassComponent {
  protected readonly exampleCode = RX_STATE_CLASS_CODE;
  protected readonly steps = STEPS;

  private readonly state = inject<RxState<TimerState>>(RxState);

  protected readonly ticks = this.state.signal('ticks');
  protected readonly step = this.state.signal('step');
  protected readonly running = this.state.signal('running');
  protected readonly perSecond = this.state.computed((s) => s.step() * 2);

  protected readonly log = signal<{ id: number; text: string }[]>([]);
  private nextId = 0;

  constructor() {
    this.state.set({ ticks: 0, step: 1, running: true });

    this.state.connect(
      'ticks',
      this.state
        .select('running')
        .pipe(switchMap((running) => (running ? interval(500) : EMPTY))),
      (state) => state.ticks + state.step,
    );

    this.state.hold(
      this.state
        .select('ticks')
        .pipe(filter((ticks) => ticks > 0 && ticks % 25 === 0)),
      (ticks) => this.addLog(`hold(): passed ${ticks} ticks`),
    );
  }

  toggle(): void {
    this.state.set('running', (s) => !s.running);
  }

  setStep(step: number): void {
    this.state.set({ step });
  }

  reset(): void {
    this.state.set({ ticks: 0 });
  }

  readOnce(): void {
    this.addLog(
      `get('ticks') returned ${this.state.get('ticks')}, a snapshot that won't update`,
    );
  }

  private addLog(text: string): void {
    this.log.update((log) =>
      [{ id: this.nextId++, text }, ...log].slice(0, 20),
    );
  }
}
