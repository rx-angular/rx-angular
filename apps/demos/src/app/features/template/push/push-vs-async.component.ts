import { AsyncPipe } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  Pipe,
  PipeTransform,
  signal,
  viewChild,
} from '@angular/core';
import { RxPush } from '@rx-angular/template/push';
import { BehaviorSubject, Observable } from 'rxjs';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';

const CARD_COUNT = 100;
const CARD_COST_MS = 3;

type Mode = 'async' | 'push';

const MODES: { name: Mode; label: string; hint: string }[] = [
  {
    name: 'async',
    label: '| async',
    hint: 'Each card marks itself and its ancestors dirty. Angular renders all cards in one task.',
  },
  {
    name: 'push',
    label: "| push: 'normal'",
    hint: 'Each card schedules its own render on the normal strategy. The scheduler runs them in frame-sized chunks.',
  },
];

interface RunResult {
  total: number;
  longestFrame: number;
  dropped: number;
}

interface Measurement {
  mode: Mode;
  value: number;
  start: number;
  longestFrame: number;
  dropped: number;
}

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const PUSH_VS_ASYNC_CODE = `// The parent renders 100 cards and gives each the same Observable.
@Component({
  selector: 'app-card',
  imports: [AsyncPipe, RxPush, FormatPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`
    <!-- Marks this card and its ancestors dirty: all 100 cards render in one task. -->
    {{ value$() | async | format }}

    <!-- Schedules this card's render on its own: the work is split across frames. -->
    {{ value$() | push: 'normal' | format }}
  \`,
})
export class CardComponent {
  readonly value$ = input.required<Observable<number>>();
}

// format costs ~3 ms per call, like a heavy card would.`;

/** The look of a card. Even and odd values get a different tint. */
const CARD_STYLES = `
  .card-cell {
    display: block;
    padding: 0.3rem 0;
    border: 1px solid var(--rxa-border);
    border-radius: 4px;
    background: var(--rxa-surface-2);
    font-family: var(--rxa-mono);
    font-size: 0.75rem;
    font-variant-numeric: tabular-nums;
    text-align: center;
    color: var(--rxa-text);
  }
  .card-cell[data-even='true'] {
    border-color: rgba(var(--rxa-brand-rgb), 0.35);
    background: rgba(var(--rxa-brand-rgb), 0.1);
  }
`;

/** Blocks the main thread for `ms`, like an expensive card would. */
function burn(ms: number): void {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    // busy wait on purpose
  }
}

/**
 * Formats a value and costs CARD_COST_MS of main-thread time. A pure pipe,
 * so it only runs when the value changes, not on every check.
 */
@Pipe({ name: 'slowFormat', standalone: true })
export class SlowFormatPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    burn(CARD_COST_MS);
    return value == null ? '' : String(value);
  }
}

@Component({
  selector: 'rxa-async-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AsyncPipe, SlowFormatPipe],
  styles: [CARD_STYLES],
  template: `
    @let value = value$() | async;
    <span
      class="card-cell"
      [attr.data-v]="value"
      [attr.data-even]="value !== null && value % 2 === 0"
      >{{ value | slowFormat }}</span
    >
  `,
})
export class AsyncCardComponent {
  readonly value$ = input.required<Observable<number>>();
}

@Component({
  selector: 'rxa-push-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RxPush, SlowFormatPipe],
  styles: [CARD_STYLES],
  template: `
    @let value = value$() | push: 'normal';
    <span
      class="card-cell"
      [attr.data-v]="value"
      [attr.data-even]="value !== null && value % 2 === 0"
      >{{ value | slowFormat }}</span
    >
  `,
})
export class PushCardComponent {
  readonly value$ = input.required<Observable<number>>();
}

@Component({
  selector: 'rxa-push-vs-async',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AsyncCardComponent,
    PushCardComponent,
    DocsLinkComponent,
    CodeHighlightComponent,
  ],
  template: `
    <rxa-docs-link
      docs="packages/template/legacy/push-pipe"
      source="apps/demos/src/app/features/template/push"
    />

    <h2>Push pipe vs. async pipe</h2>
    <p class="text-muted">
      {{ cardCount }} cards bind the same Observable, and each card costs
      {{ cardCost }} ms to render. Update the value with <code>| async</code>,
      then with <code>| push</code>. The total work is the same; what changes is
      whether it runs in one long task or in chunks between frames.
    </p>

    <div class="card p-3 mb-3">
      <div class="controls">
        <div class="modes" role="group" aria-label="Pipe used by the cards">
          @for (m of modes; track m.name) {
            <button
              class="btn btn-sm"
              [class.btn-secondary]="mode() === m.name"
              [class.btn-outline-secondary]="mode() !== m.name"
              [attr.aria-pressed]="mode() === m.name"
              [disabled]="running()"
              (click)="mode.set(m.name)"
            >
              <code>{{ m.label }}</code>
            </button>
          }
        </div>
        <button
          class="btn btn-primary"
          [disabled]="running()"
          (click)="update()"
        >
          {{ running() ? 'Rendering…' : 'Update ' + cardCount + ' cards' }}
        </button>
      </div>
      <p class="hint">{{ hint() }}</p>

      <p class="hint">
        <span class="motion-only">
          The ball is moved by JavaScript on every frame: it
          <strong>freezes</strong> while the main thread is blocked.
        </span>
        <span class="reduced-only">
          The frame counter goes up on every frame: it <strong>stops</strong>
          while the main thread is blocked.
        </span>
      </p>
      <div class="track" #track>
        <span class="ball" #ball></span>
        <span class="frame-clock" #clock aria-hidden="true"></span>
      </div>

      <div class="cards" #cards>
        @if (mode() === 'async') {
          @for (i of cardIds; track i) {
            <rxa-async-card [value$]="value$" />
          }
        } @else {
          @for (i of cardIds; track i) {
            <rxa-push-card [value$]="value$" />
          }
        }
      </div>
      <p class="small text-muted mt-2 mb-0" #count aria-live="off">
        0 / {{ cardCount }} cards show the new value
      </p>
    </div>

    <div class="card p-3 mb-3">
      <h3 class="step">Results</h3>
      @if (hasResults()) {
        <table class="results">
          <thead>
            <tr>
              <th scope="col">Cards bind with</th>
              <th scope="col" class="num">Total</th>
              <th scope="col" class="num" title="Over 50 ms is a long task">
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
          <tbody>
            @for (m of modes; track m.name) {
              <tr>
                <td>
                  <code>{{ m.label }}</code>
                </td>
                @if (results()[m.name]; as r) {
                  <td class="num">{{ ms(r.total) }}</td>
                  <td class="num" [attr.data-verdict]="verdict(r)">
                    {{ ms(r.longestFrame) }}
                  </td>
                  <td class="num">{{ r.dropped }}</td>
                } @else {
                  <td class="num text-muted">–</td>
                  <td class="num text-muted">–</td>
                  <td class="num text-muted">–</td>
                }
              </tr>
            }
          </tbody>
        </table>
        <p class="hint mb-0">
          <code>push</code> takes about as long in total, but no single frame
          blocks the page. That per-binding scheduling is what
          <code>async</code> cannot do.
        </p>
      } @else {
        <p class="text-muted mb-0">
          Update with <code>| async</code>, then switch to
          <code>| push</code> and update again.
        </p>
      }
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="card.component.ts" [code]="exampleCode" />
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
      .controls {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
      }
      .modes {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem;
      }
      .modes code {
        padding: 0;
        background: none;
        color: inherit;
        font-size: 0.8rem;
      }
      .hint {
        margin: 0.5rem 0;
        font-size: 0.85rem;
        color: var(--rxa-text-muted);
      }
      .hint strong {
        color: var(--rxa-text);
      }
      .step {
        margin: 0 0 0.5rem;
        font-size: 0.95rem;
        font-weight: 600;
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
      .cards {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(2.6rem, 1fr));
        gap: 4px;
        margin-top: 0.75rem;
      }
      .cards > * {
        min-width: 0;
      }
      .results {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.85rem;
        font-variant-numeric: tabular-nums;
      }
      .results th,
      .results td {
        padding: 0.3rem 0.4rem;
        border-bottom: 1px solid var(--rxa-border);
        text-align: left;
      }
      .results thead th {
        font-size: 0.75rem;
        font-weight: 600;
        color: var(--rxa-text-muted);
        vertical-align: bottom;
      }
      .results .num {
        text-align: right;
        white-space: nowrap;
      }
      .results code {
        padding: 0;
        background: none;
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
    `,
  ],
})
export class PushVsAsyncComponent {
  protected readonly exampleCode = PUSH_VS_ASYNC_CODE;
  protected readonly modes = MODES;
  protected readonly cardCount = CARD_COUNT;
  protected readonly cardCost = CARD_COST_MS;
  protected readonly cardIds = Array.from({ length: CARD_COUNT }, (_, i) => i);

  protected readonly mode = signal<Mode>('async');
  protected readonly running = signal(false);
  protected readonly results = signal<Partial<Record<Mode, RunResult>>>({});

  private readonly source = new BehaviorSubject<number>(1);
  protected readonly value$: Observable<number> = this.source.asObservable();

  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private readonly ball = viewChild.required<ElementRef<HTMLElement>>('ball');
  private readonly clock = viewChild.required<ElementRef<HTMLElement>>('clock');
  private readonly cardsBox =
    viewChild.required<ElementRef<HTMLElement>>('cards');
  private readonly count = viewChild.required<ElementRef<HTMLElement>>('count');
  private readonly destroyRef = inject(DestroyRef);
  private measurement: Measurement | null = null;

  constructor() {
    afterNextRender(() => this.animate());
  }

  protected hint(): string {
    return MODES.find((m) => m.name === this.mode())?.hint ?? '';
  }

  protected hasResults(): boolean {
    return Object.keys(this.results()).length > 0;
  }

  protected update(): void {
    if (this.running()) {
      return;
    }
    this.running.set(true);
    // Start in a fresh task, so the click's own work is not measured.
    setTimeout(() => {
      const value = this.source.value + 1;
      this.measurement = {
        mode: this.mode(),
        value,
        start: performance.now(),
        longestFrame: 0,
        dropped: 0,
      };
      this.source.next(value);
    });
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

  /**
   * One requestAnimationFrame loop moves the ball, counts the cards that show
   * the new value and measures the frames of a run. It writes to the DOM
   * directly, so it never triggers change detection itself.
   */
  private animate(): void {
    const ball = this.ball().nativeElement;
    const clock = this.clock().nativeElement;
    const track = this.track().nativeElement;
    const cardsBox = this.cardsBox().nativeElement;
    const countEl = this.count().nativeElement;
    const frameBudget = 1000 / 60;
    let last = performance.now();
    let frames = 0;
    let rafId = 0;

    const frame = () => {
      const now = performance.now();
      const value = String(this.source.value);
      const cells = cardsBox.querySelectorAll<HTMLElement>('.card-cell');
      let fresh = 0;
      cells.forEach((cell) => {
        if (cell.dataset['v'] === value) {
          fresh++;
        }
      });
      countEl.textContent = `${fresh} / ${CARD_COUNT} cards show the new value`;

      const m = this.measurement;
      if (m) {
        const gap = now - Math.max(last, m.start);
        m.longestFrame = Math.max(m.longestFrame, gap);
        m.dropped += Math.max(0, Math.round((now - last) / frameBudget) - 1);
        if (fresh === CARD_COUNT) {
          this.finish(m, now);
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

  private finish(m: Measurement, now: number): void {
    this.measurement = null;
    this.results.update((results) => ({
      ...results,
      [m.mode]: {
        total: now - m.start,
        longestFrame: m.longestFrame,
        dropped: m.dropped,
      },
    }));
    this.running.set(false);
  }
}
