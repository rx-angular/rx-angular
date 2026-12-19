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
import { RxFor } from '@rx-angular/template/for';
import { BehaviorSubject, Subject } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import {
  createTiles,
  HeavyTileComponent,
  Tile,
  TILE_COST_MS,
} from './heavy-tile.component';

const TILE_COUNT = 300;

type StrategyName =
  | 'native'
  | 'local'
  | 'immediate'
  | 'userBlocking'
  | 'normal'
  | 'low'
  | 'idle';

interface StrategyRow {
  name: StrategyName;
  /** After this, the strategy's work goes ahead of newer work. */
  deadline: string;
}

const GROUPS: { label: string; strategies: StrategyRow[] }[] = [
  {
    label: 'Native · render everything at once',
    strategies: [
      { name: 'native', deadline: '—' },
      { name: 'local', deadline: '—' },
    ],
  },
  {
    label: 'Concurrent · render in chunks, by priority',
    strategies: [
      { name: 'immediate', deadline: '−1 ms' },
      { name: 'userBlocking', deadline: '250 ms' },
      { name: 'normal', deadline: '5 s' },
      { name: 'low', deadline: '10 s' },
      { name: 'idle', deadline: 'none' },
    ],
  },
];

interface RunResult {
  /** From the start of the render until rxFor's renderCallback. */
  total: number;
  /** The longest gap between two animation frames during the run. */
  longestFrame: number;
  /** Frames the display could have shown but the main thread was busy. */
  dropped: number;
}

interface Measurement {
  strategy: StrategyName;
  start: number;
  end: number | null;
  longestFrame: number;
  dropped: number;
}

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const ESSENTIALS_CODE = `@Component({
  template: \`<rxa-heavy-tile
    [tile]="tile"
    *rxFor="let tile of tiles$; strategy: strategy(); renderCallback: rendered$"
  />\`,
})
export class EssentialsComponent {
  strategy = signal<RxStrategyNames>('native'); // or 'normal', 'idle', …
  tiles$ = new BehaviorSubject<Tile[]>([]); // 300 tiles, ~4 ms each
  rendered$ = new Subject<Tile[]>(); // emits once all tiles are rendered
}`;

@Component({
  selector: 'rxa-strategies-essentials',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DocsLinkComponent,
    CodeHighlightComponent,
    RxFor,
    HeavyTileComponent,
  ],
  template: `
    <rxa-docs-link
      docs="packages/template/how-to/tune-rendering-with-strategies"
      source="apps/demos/src/app/features/template/strategies/essentials"
    />

    <h2>Render strategies: does the page stay responsive?</h2>
    <p class="text-muted">
      Each tile costs {{ tileCost }} ms of main-thread time to create, so
      {{ tileCount }} tiles are {{ (tileCount * tileCost) / 1000 }} s of work.
      <code>*rxFor</code> renders them with the strategy you pick: in one go, or
      in chunks that yield to the browser between frames.
    </p>

    <div class="lab">
      <section class="card p-3 strategies">
        <h3 class="step">1. Pick a strategy</h3>
        <table class="results">
          <thead>
            <tr>
              <th scope="col">Strategy</th>
              <th
                scope="col"
                class="deadline"
                title="After this, the strategy's work goes ahead of newer work. It still renders in chunks; only immediate renders everything at once"
              >
                Deadline
              </th>
              <th scope="col" class="num">Total</th>
              <th
                scope="col"
                class="num"
                title="Over 50 ms counts as a long task"
              >
                Longest frame
              </th>
              <th
                scope="col"
                class="num"
                title="Frames missed at 60 fps while the main thread was busy"
              >
                Frames missed
              </th>
            </tr>
          </thead>
          @for (group of groups; track group.label) {
            <tbody>
              <tr class="group">
                <th colspan="5" scope="rowgroup">{{ group.label }}</th>
              </tr>
              @for (row of group.strategies; track row.name) {
                <tr
                  class="strategy-row"
                  [class.selected]="strategy() === row.name"
                  (click)="select(row.name)"
                >
                  <td>
                    <label>
                      <input
                        type="radio"
                        name="essentials-strategy"
                        [value]="row.name"
                        [checked]="strategy() === row.name"
                        [disabled]="running()"
                        (change)="select(row.name)"
                      />
                      <code>{{ row.name }}</code>
                    </label>
                  </td>
                  <td class="deadline">{{ row.deadline }}</td>
                  @if (results()[row.name]; as result) {
                    <td class="num">{{ ms(result.total) }}</td>
                    <td class="num" [attr.data-verdict]="verdict(result)">
                      {{ ms(result.longestFrame) }}
                    </td>
                    <td class="num">{{ result.dropped }}</td>
                  } @else {
                    <td class="num empty">–</td>
                    <td class="num empty">–</td>
                    <td class="num empty">–</td>
                  }
                </tr>
              }
            </tbody>
          }
        </table>
      </section>

      <section class="card p-3 stage">
        <h3 class="step">2. Render and watch the ball</h3>
        <div class="actions">
          <button
            class="btn btn-primary"
            (click)="render()"
            [disabled]="running()"
          >
            {{ running() ? 'Rendering…' : 'Render ' + tileCount + ' tiles' }}
            ({{ strategy() }})
          </button>
          <button class="btn btn-link" (click)="clear()">Clear</button>
        </div>
        <p class="hint">
          <span class="motion-only">
            The ball is moved by JavaScript on every frame. It
            <strong>freezes</strong> while a strategy blocks the main thread and
            <strong>keeps moving</strong> while one renders in chunks.
          </span>
          <span class="reduced-only">
            The frame counter goes up on every frame. It
            <strong>stops</strong> while a strategy blocks the main thread and
            <strong>keeps counting</strong> while one renders in chunks.
          </span>
        </p>

        <div class="track" #track>
          <span class="ball" #ball></span>
          <span class="frame-clock" #clock aria-hidden="true"></span>
        </div>

        <div class="rxa-stat-row readout">
          <div class="rxa-stat">
            <span class="rxa-stat-label">Frames / s</span>
            <span class="rxa-stat-value" #fps>–</span>
          </div>
          <div class="rxa-stat">
            <span class="rxa-stat-label">Tiles rendered</span>
            <span class="rxa-stat-value" #count>0 / {{ tileCount }}</span>
          </div>
        </div>

        <div class="tiles" #tiles>
          <rxa-heavy-tile
            *rxFor="
              let tile of tiles$;
              strategy: strategy();
              renderCallback: rendered$
            "
            [tile]="tile"
          />
        </div>
      </section>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="essentials.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      h2 {
        margin-bottom: 0.25rem;
      }
      .lab {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 0.75rem;
      }
      @media (min-width: 720px) {
        .lab {
          grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
        }
      }
      .lab > .card {
        margin: 0;
        min-width: 0;
      }
      .step {
        margin: 0 0 0.5rem;
        font-size: 0.95rem;
        font-weight: 600;
        color: var(--rxa-text);
      }

      /* Strategy picker and results */
      .results {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.82rem;
        font-variant-numeric: tabular-nums;
      }
      .results th,
      .results td {
        padding: 0.2rem 0.3rem;
        border-bottom: 1px solid var(--rxa-border);
        vertical-align: middle;
      }
      .results thead th {
        font-size: 0.66rem;
        font-weight: 700;
        color: var(--rxa-text-muted);
        line-height: 1.2;
        white-space: normal;
        vertical-align: bottom;
      }
      .results .group th {
        padding-top: 0.45rem;
        font-size: 0.7rem;
        font-weight: 600;
        color: var(--rxa-text-muted);
        background: var(--rxa-surface-2);
      }
      .results .strategy-row {
        cursor: pointer;
      }
      .results .strategy-row:hover {
        background: var(--rxa-surface-2);
      }
      .results .strategy-row.selected {
        background: rgba(var(--rxa-brand-rgb), 0.12);
      }
      .results label {
        display: flex;
        align-items: center;
        gap: 0.35rem;
        margin: 0;
        cursor: pointer;
        white-space: nowrap;
      }
      .results input {
        accent-color: var(--rxa-brand);
        margin: 0;
      }
      .results code {
        padding: 0;
        font-size: 0.8rem;
        background: none;
      }
      .num {
        text-align: right;
        white-space: nowrap;
      }
      .deadline {
        color: var(--rxa-text-muted);
        white-space: nowrap;
      }
      .empty {
        color: var(--rxa-text-muted);
      }
      [data-verdict='good'] {
        color: var(--rxa-success);
        font-weight: 700;
      }
      [data-verdict='meh'] {
        color: var(--rxa-warn);
        font-weight: 700;
      }
      [data-verdict='bad'] {
        color: var(--rxa-danger);
        font-weight: 700;
      }

      /* Stage */
      .actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
      }
      .hint {
        margin: 0.5rem 0;
        font-size: 0.8rem;
        color: var(--rxa-text-muted);
      }
      .hint strong {
        color: var(--rxa-text);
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
        box-shadow: var(--rxa-shadow-sm);
        will-change: transform;
      }
      .readout {
        margin: 0.5rem 0;
      }
      .readout .rxa-stat {
        flex: 1 1 0;
      }
      .tiles {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(12px, 1fr));
        align-content: start;
        gap: 3px;
        height: 132px;
        overflow: auto;
        padding: 0.4rem;
        border: 1px dashed var(--rxa-border-strong);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface);
      }
      .tiles:empty::before {
        content: 'The tiles appear here.';
        grid-column: 1 / -1;
        align-self: center;
        padding-top: 2.75rem;
        text-align: center;
        font-size: 0.8rem;
        color: var(--rxa-text-muted);
      }

      @media (max-width: 479px) {
        .deadline {
          display: none;
        }
      }
    `,
  ],
})
export class StrategiesEssentialsComponent {
  protected readonly exampleCode = ESSENTIALS_CODE;
  protected readonly groups = GROUPS;
  protected readonly tileCount = TILE_COUNT;
  protected readonly tileCost = TILE_COST_MS;

  protected readonly strategy = signal<StrategyName>('native');
  protected readonly running = signal(false);
  protected readonly results = signal<Partial<Record<StrategyName, RunResult>>>(
    {},
  );

  protected readonly tiles$ = new BehaviorSubject<Tile[]>([]);
  protected readonly rendered$ = new Subject<Tile[]>();

  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private readonly ball = viewChild.required<ElementRef<HTMLElement>>('ball');
  private readonly clock = viewChild.required<ElementRef<HTMLElement>>('clock');
  private readonly fps = viewChild.required<ElementRef<HTMLElement>>('fps');
  private readonly count = viewChild.required<ElementRef<HTMLElement>>('count');
  private readonly tilesBox =
    viewChild.required<ElementRef<HTMLElement>>('tiles');

  private readonly destroyRef = inject(DestroyRef);
  private run = 0;
  private measurement: Measurement | null = null;
  private startAfterClear = false;

  constructor() {
    const subscription = this.rendered$.subscribe((tiles) => {
      if (tiles.length) {
        if (this.measurement && this.measurement.end === null) {
          this.measurement.end = performance.now();
        }
      } else if (this.startAfterClear) {
        this.startAfterClear = false;
        // Start in a fresh task, not inside rxFor's render callback.
        setTimeout(() => this.start());
      }
    });
    this.destroyRef.onDestroy(() => subscription.unsubscribe());

    afterNextRender(() => this.animate());
  }

  protected select(name: StrategyName): void {
    if (!this.running()) {
      this.strategy.set(name);
    }
  }

  protected render(): void {
    if (this.running()) {
      return;
    }
    this.running.set(true);
    if (this.tiles$.value.length) {
      // Start every run from an empty list so the runs are comparable.
      this.startAfterClear = true;
      this.tiles$.next([]);
    } else {
      this.start();
    }
  }

  protected clear(): void {
    this.startAfterClear = false;
    this.measurement = null;
    this.running.set(false);
    this.tiles$.next([]);
  }

  protected ms(value: number): string {
    return `${Math.round(value).toLocaleString('en-US')} ms`;
  }

  protected verdict(result: RunResult): 'good' | 'meh' | 'bad' {
    return result.longestFrame > 100
      ? 'bad'
      : result.longestFrame > 50
        ? 'meh'
        : 'good';
  }

  private start(): void {
    this.measurement = {
      strategy: this.strategy(),
      start: performance.now(),
      end: null,
      longestFrame: 0,
      dropped: 0,
    };
    this.tiles$.next(createTiles(TILE_COUNT, ++this.run));
  }

  /**
   * One requestAnimationFrame loop moves the ball, updates the readouts and
   * measures the frames of a run. It writes to the DOM directly, so it never
   * needs change detection itself.
   */
  private animate(): void {
    const ball = this.ball().nativeElement;
    const clock = this.clock().nativeElement;
    let frames = 0;
    const track = this.track().nativeElement;
    const fpsEl = this.fps().nativeElement;
    const countEl = this.count().nativeElement;
    const tilesBox = this.tilesBox().nativeElement;

    // Frames are counted against a 60 fps budget, whatever the display's
    // refresh rate: a 14 ms chunk is on time at 60 fps, a late frame at 120.
    const frameBudget = 1000 / 60;
    let last = performance.now();
    let fpsFrames = 0;
    let fpsSince = last;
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
        if (measurement.end !== null) {
          this.finish(measurement);
        }
      }
      last = now;

      // A ping-pong between both ends of the track, two seconds per lap.
      const phase = (now % 2000) / 1000;
      const progress = phase < 1 ? phase : 2 - phase;
      const room = track.clientWidth - ball.offsetWidth - 6;
      ball.style.transform = `translateX(${progress * room}px)`;
      clock.textContent = `frame ${++frames}`;

      fpsFrames++;
      if (now - fpsSince >= 500) {
        fpsEl.textContent = String(
          Math.round((fpsFrames * 1000) / (now - fpsSince)),
        );
        fpsFrames = 0;
        fpsSince = now;
      }
      countEl.textContent = `${tilesBox.childElementCount} / ${TILE_COUNT}`;

      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);

    this.destroyRef.onDestroy(() => cancelAnimationFrame(rafId));
  }

  private finish(measurement: Measurement): void {
    this.measurement = null;
    this.results.update((results) => ({
      ...results,
      [measurement.strategy]: {
        total: measurement.end! - measurement.start,
        longestFrame: measurement.longestFrame,
        dropped: measurement.dropped,
      },
    }));
    this.running.set(false);
  }
}
