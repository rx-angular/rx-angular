import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RxStrategyProvider } from '@rx-angular/cdk/render-strategies';
import { merge, Subscription } from 'rxjs';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';

const JOB_COUNT = 300;
const JOB_COST_MS = 4;

/** `noop` is left out: its behavior never calls the work. */
const HIDDEN = ['noop'];

const HINTS: Record<string, string> = {
  loop: 'No scheduling: a for loop runs every job in one task.',
  native: 'Runs the job right away, inside subscribe(): like the loop.',
  local: 'Runs on the next animation frame: every job in that one frame.',
  immediate: 'Highest priority; chunks per frame, then flushes at once.',
  userBlocking: 'Chunks per frame, flushes what is left after 250 ms.',
  normal: 'Chunks per frame, flushes what is left after 5 s.',
  low: 'Chunks per frame, flushes what is left after 10 s.',
  idle: 'Chunks per frame, never flushes.',
};

interface RunResult {
  jobs: number;
  total: number;
  longestFrame: number;
  dropped: number;
}

interface Measurement {
  mode: string;
  coalesced: boolean;
  start: number;
  lastJobAt: number;
  jobs: number;
  longestFrame: number;
  dropped: number;
}

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const exampleCode = (strategy: string, coalesce: boolean) =>
  `export class SearchIndexComponent {
  private readonly strategies = inject(RxStrategyProvider);

  buildIndex(docs: Doc[]) {
    // one scheduled task per document, instead of one long loop
    merge(
      ...docs.map((doc) =>
        this.strategies.schedule(() => this.index(doc), {
          strategy: '${strategy}',${coalesce ? '\n          scope: this, // coalesce: only one task per scope at a time' : ''}
        }),
      ),
    ).subscribe();
  }
}

// Without a strategy option, schedule() uses strategies.primaryStrategy.`;

/**
 * RxStrategyProvider.schedule() splitting CPU work into tasks that the
 * strategies run between frames, against a plain loop.
 */
@Component({
  selector: 'rxa-strategy-provider-demo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/cdk/reference/rx-strategy-provider"
      source="apps/demos/src/app/features/cdk/strategy-provider"
    />

    <h2>RxStrategyProvider: schedule() work between frames</h2>
    <p class="text-muted">
      {{ jobCount }} jobs of {{ jobCost }} ms of CPU each, a stand-in for
      indexing documents: {{ (jobCount * jobCost) / 1000 }} s of work. Run them
      in a plain loop, or schedule each one with <code>schedule()</code> on a
      strategy and watch the page keep moving.
    </p>

    <div class="card p-3 mb-3">
      <div class="caption">
        <code>strategyNames</code>, plus a plain loop to compare
      </div>
      <div class="modes" role="group" aria-label="How to run the jobs">
        @for (name of modes; track name) {
          <button
            class="btn btn-sm"
            [attr.aria-pressed]="mode() === name"
            [class.btn-secondary]="mode() === name"
            [class.btn-outline-secondary]="mode() !== name"
            [disabled]="running()"
            (click)="setMode(name)"
          >
            {{ name === 'loop' ? 'plain loop' : name }}
            @if (name === primaryStrategy) {
              <span class="primary-tag">primary</span>
            }
          </button>
        }
      </div>
      <p class="hint">
        @if (mode() !== 'loop') {
          <code>{{ mode() }}</code
          >:
        }
        {{ hint(mode()) }}
      </p>

      <label class="check">
        <input
          type="checkbox"
          [checked]="coalesce()"
          [disabled]="mode() === 'loop' || running()"
          (change)="setCoalesce(!coalesce())"
        />
        <span>Pass <code>scope: this</code> to every call</span>
      </label>

      <div class="actions">
        <button class="btn btn-primary" [disabled]="running()" (click)="run()">
          {{ running() ? 'Running…' : 'Run ' + jobCount + ' jobs' }}
        </button>
        <span class="text-muted small">
          <span class="motion-only">
            The ball is moved by JavaScript on every frame: it freezes while the
            main thread is blocked.
          </span>
          <span class="reduced-only">
            The frame counter goes up on every frame: it stops while the main
            thread is blocked.
          </span>
        </span>
      </div>

      <div class="track" #track>
        <span class="ball" #ball></span>
        <span class="frame-clock" #clock aria-hidden="true"></span>
      </div>
      <div class="progress-row">
        <div class="bar"><span #bar></span></div>
        <span class="small text-muted" #count>0 / {{ jobCount }} jobs</span>
      </div>
    </div>

    <div class="card p-3 mb-3">
      <h3 class="rxa-demo-section-title">Results</h3>
      @if (resultRows().length) {
        <table class="results">
          <thead>
            <tr>
              <th>Run</th>
              <th>Jobs run</th>
              <th>Total</th>
              <th>Longest frame</th>
              <th
                title="Frames missed at 60 fps while the main thread was busy"
              >
                Frames missed
              </th>
            </tr>
          </thead>
          <tbody>
            @for (row of resultRows(); track row.key) {
              <tr>
                <td>
                  <code>{{ row.label }}</code>
                </td>
                <td [class.warn]="row.result.jobs < jobCount">
                  {{ row.result.jobs }}
                </td>
                <td>{{ ms(row.result.total) }}</td>
                <td [class.bad]="row.result.longestFrame > 100">
                  {{ ms(row.result.longestFrame) }}
                </td>
                <td [class.bad]="row.result.dropped > 10">
                  {{ row.result.dropped }}
                </td>
              </tr>
            }
          </tbody>
        </table>
        @if (coalescedRun()) {
          <p class="hint mb-0">
            With <code>scope: this</code>, a call is dropped while another task
            of the same scope is pending: meant for coalescing repeated work,
            like change detection, not for a batch of distinct jobs.
          </p>
        }
      } @else {
        <p class="text-muted mb-0">
          Run the plain loop, then <code>normal</code>: the same work, but the
          page keeps animating.
        </p>
      }
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="search-index.component.ts" [code]="code()" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .caption {
        font-size: 0.75rem;
        color: var(--rxa-text-muted);
        margin-bottom: 0.35rem;
      }
      .modes {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem;
      }
      .primary-tag {
        margin-left: 0.3rem;
        padding: 0 0.35rem;
        border-radius: var(--rxa-radius-pill);
        background: var(--rxa-surface-3);
        color: var(--rxa-text-muted);
        font-size: 0.65rem;
        font-weight: 600;
      }
      .hint {
        margin: 0.5rem 0;
        font-size: 0.8rem;
        color: var(--rxa-text-muted);
      }
      .check {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        margin: 0 0 0.75rem;
        font-size: 0.875rem;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem;
        margin-bottom: 0.75rem;
      }
      .track {
        position: relative;
        height: 28px;
        border-radius: var(--rxa-radius-pill);
        background: var(--rxa-surface-2);
        border: 1px solid var(--rxa-border);
        overflow: hidden;
      }
      .ball {
        position: absolute;
        top: 3px;
        left: 3px;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: var(--rxa-accent);
        will-change: transform;
      }
      .progress-row {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        margin-top: 0.6rem;
      }
      .bar {
        flex: 1;
        height: 6px;
        border-radius: var(--rxa-radius-pill);
        background: var(--rxa-surface-3);
        overflow: hidden;
      }
      .bar span {
        display: block;
        height: 100%;
        width: 0;
        background: var(--rxa-brand);
      }
      .progress-row .small {
        min-width: 7.5rem;
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      .results {
        width: 100%;
        font-size: 0.85rem;
        font-variant-numeric: tabular-nums;
      }
      .results th {
        font-size: 0.7rem;
        font-weight: 600;
        color: var(--rxa-text-muted);
        padding: 0 0.5rem 0.35rem 0;
      }
      .results td {
        padding: 0.3rem 0.5rem 0.3rem 0;
        border-top: 1px solid var(--rxa-border);
      }
      .results th,
      .results td {
        text-align: right;
      }
      .results th:first-child,
      .results td:first-child {
        text-align: left;
      }
      .results .bad {
        color: var(--rxa-danger);
        font-weight: 600;
      }
      .results .warn {
        color: var(--rxa-warn);
        font-weight: 600;
      }
    `,
  ],
})
export class StrategyProviderComponent {
  private readonly strategies = inject(RxStrategyProvider);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly jobCount = JOB_COUNT;
  protected readonly jobCost = JOB_COST_MS;
  protected readonly primaryStrategy = this.strategies.primaryStrategy;
  protected readonly modes = [
    'loop',
    ...this.strategies.strategyNames.filter((name) => !HIDDEN.includes(name)),
  ];

  protected readonly mode = signal('loop');
  protected readonly coalesce = signal(false);
  protected readonly running = signal(false);
  protected readonly results = signal<Record<string, RunResult>>({});
  protected readonly code = signal(exampleCode('normal', false));

  private measurement: Measurement | null = null;
  private subscription: Subscription | null = null;

  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private readonly ball = viewChild.required<ElementRef<HTMLElement>>('ball');
  private readonly clock = viewChild.required<ElementRef<HTMLElement>>('clock');
  private readonly bar = viewChild.required<ElementRef<HTMLElement>>('bar');
  private readonly count = viewChild.required<ElementRef<HTMLElement>>('count');

  constructor() {
    afterNextRender(() => this.animate());
    this.destroyRef.onDestroy(() => this.subscription?.unsubscribe());
  }

  protected resultRows() {
    const results = this.results();
    return Object.keys(results).map((key) => ({
      key,
      label: key.replace(/^loop$/, 'plain loop'),
      result: results[key],
    }));
  }

  protected coalescedRun(): boolean {
    return Object.keys(this.results()).some((key) => key.includes('scope'));
  }

  protected hint(mode: string): string {
    return HINTS[mode] ?? 'A custom strategy.';
  }

  protected setMode(mode: string): void {
    this.mode.set(mode);
    if (mode === 'loop') {
      this.coalesce.set(false);
    }
    this.updateCode();
  }

  protected setCoalesce(coalesce: boolean): void {
    this.coalesce.set(coalesce);
    this.updateCode();
  }

  protected run(): void {
    const mode = this.mode();
    const coalesced = this.coalesce() && mode !== 'loop';
    const start = performance.now();
    this.measurement = {
      mode,
      coalesced,
      start,
      lastJobAt: start,
      jobs: 0,
      longestFrame: 0,
      dropped: 0,
    };
    this.running.set(true);

    const job = () => {
      const until = performance.now() + JOB_COST_MS;
      while (performance.now() < until) {
        // burn CPU, as real indexing would
      }
      const measurement = this.measurement;
      if (measurement) {
        measurement.jobs++;
        measurement.lastJobAt = performance.now();
      }
    };

    // Let the button show "Running…" before the work starts.
    requestAnimationFrame(() => {
      if (mode === 'loop') {
        for (let i = 0; i < JOB_COUNT; i++) {
          job();
        }
        return;
      }
      const scope = coalesced ? this : undefined;
      this.subscription = merge(
        ...Array.from({ length: JOB_COUNT }, () =>
          this.strategies.schedule(job, { strategy: mode, scope }),
        ),
      ).subscribe();
    });
  }

  protected ms(value: number): string {
    return `${Math.round(value).toLocaleString('en-US')} ms`;
  }

  private updateCode(): void {
    const mode = this.mode();
    this.code.set(
      exampleCode(mode === 'loop' ? 'normal' : mode, this.coalesce()),
    );
  }

  /**
   * One requestAnimationFrame loop moves the ball, shows the progress and
   * measures the frames of a run, writing to the DOM directly.
   */
  private animate(): void {
    const ball = this.ball().nativeElement;
    const clock = this.clock().nativeElement;
    let frames = 0;
    const track = this.track().nativeElement;
    const bar = this.bar().nativeElement;
    const count = this.count().nativeElement;

    // Counted against a 60 fps budget, whatever the display's refresh rate.
    const frameBudget = 1000 / 60;
    let last = performance.now();
    let rafId = 0;

    const frame = () => {
      const now = performance.now();
      const measurement = this.measurement;

      if (measurement) {
        const gap = now - Math.max(last, measurement.start);
        measurement.longestFrame = Math.max(measurement.longestFrame, gap);
        measurement.dropped += Math.max(
          0,
          Math.round((now - last) / frameBudget) - 1,
        );
        bar.style.width = `${(measurement.jobs / JOB_COUNT) * 100}%`;
        count.textContent = `${measurement.jobs} / ${JOB_COUNT} jobs`;

        const done = measurement.jobs === JOB_COUNT;
        // A coalesced run drops calls, so it ends once the jobs stop coming.
        const settled =
          measurement.coalesced &&
          measurement.jobs > 0 &&
          now - measurement.lastJobAt > 300;
        if (done || settled) {
          this.finish(measurement);
        }
      }
      last = now;

      const phase = (now % 2000) / 1000;
      const progress = phase < 1 ? phase : 2 - phase;
      const room = track.clientWidth - ball.offsetWidth - 6;
      ball.style.transform = `translateX(${progress * room}px)`;
      clock.textContent = `frame ${++frames}`;

      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    this.destroyRef.onDestroy(() => cancelAnimationFrame(rafId));
  }

  private finish(measurement: Measurement): void {
    this.measurement = null;
    this.subscription?.unsubscribe();
    this.subscription = null;
    const key =
      measurement.mode + (measurement.coalesced ? ', scope: this' : '');
    this.results.update((results) => ({
      ...results,
      [key]: {
        jobs: measurement.jobs,
        total: measurement.lastJobAt - measurement.start,
        longestFrame: measurement.longestFrame,
        dropped: measurement.dropped,
      },
    }));
    this.running.set(false);
  }
}
