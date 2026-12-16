import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Pipe,
  PipeTransform,
  signal,
  viewChild,
} from '@angular/core';
import { RxStrategyNames } from '@rx-angular/cdk/render-strategies';
import { RxLet } from '@rx-angular/template/let';
import { BehaviorSubject } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';

const COLUMNS = 32;
const ROWS = 20;
const PIXEL_COST_MS = 1;

type Layer = 'house' | 'hills' | 'sun' | 'sky';
type Mode = 'layers' | 'single';

interface LayerInfo {
  layer: Layer;
  label: string;
  strategy: RxStrategyNames<string>;
}

/** The subject first: what people look at gets the highest priority. */
const LAYERS: LayerInfo[] = [
  { layer: 'house', label: 'House, the subject', strategy: 'userBlocking' },
  { layer: 'hills', label: 'Hills', strategy: 'normal' },
  { layer: 'sun', label: 'Sun', strategy: 'low' },
  { layer: 'sky', label: 'Sky, the background', strategy: 'idle' },
];

const SINGLE_STRATEGY: RxStrategyNames<string> = 'normal';

interface Pixel {
  id: number;
  layer: Layer;
  /** A design token, so the picture follows the light and dark theme. */
  color: string;
}

/** Draws the picture: a house on hills under the sun. */
function drawScene(): Pixel[] {
  const pixels: Pixel[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLUMNS; x++) {
      pixels.push({ id: y * COLUMNS + x, ...pixelAt(x, y) });
    }
  }
  return pixels;
}

function pixelAt(x: number, y: number): Omit<Pixel, 'id'> {
  const inDoor = x >= 9 && x <= 10 && y >= 13 && y <= 16;
  const inWindow = x >= 12 && x <= 13 && y >= 11 && y <= 12;
  const inWall = x >= 6 && x <= 15 && y >= 10 && y <= 16;
  const inRoof = y >= 5 && y <= 9 && Math.abs(x - 10.5) <= y - 4;
  if (inDoor) {
    return { layer: 'house', color: 'var(--rxa-text)' };
  }
  if (inWindow) {
    return { layer: 'house', color: 'var(--rxa-warn-bg)' };
  }
  if (inWall) {
    return { layer: 'house', color: 'var(--rxa-accent)' };
  }
  if (inRoof) {
    return { layer: 'house', color: 'var(--rxa-danger)' };
  }
  if ((x - 25) ** 2 + (y - 4) ** 2 <= 7) {
    return { layer: 'sun', color: 'var(--rxa-warn)' };
  }
  if (y >= 14 + Math.round(2 * Math.sin((x + 3) / 5))) {
    return { layer: 'hills', color: 'var(--rxa-success)' };
  }
  return { layer: 'sky', color: 'var(--rxa-info-bg)' };
}

const SCENE = drawScene();

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const PIXEL_PRIORITY_CODE = `const STRATEGY_BY_LAYER: Record<Layer, RxStrategyNames> = {
  house: 'userBlocking', // the subject: people look here first
  hills: 'normal',
  sun: 'low',
  sky: 'idle', // the background can wait
};

@Component({
  imports: [RxLet, PaintPipe],
  template: \`
    @for (pixel of pixels; track pixel.id) {
      <span
        *rxLet="painted$; let painted; strategy: strategyFor(pixel)"
        [style.background]="pixel | paint: painted"
      ></span>
    }
  \`,
})
export class PictureComponent {
  readonly pixels = drawScene(); // 640 pixels, painting one costs ~1 ms
  readonly painted$ = new BehaviorSubject(false);

  strategyFor(pixel: Pixel) {
    return STRATEGY_BY_LAYER[pixel.layer];
  }

  paint() {
    // One emission: every pixel schedules its own render on its strategy.
    this.painted$.next(true);
  }
}`;

/** Blocks the main thread for `ms`, like an expensive component would. */
function burn(ms: number): void {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    // busy wait on purpose
  }
}

/**
 * Returns the pixel's color when painted. Painting costs PIXEL_COST_MS of
 * main-thread time; a pure pipe, so it only runs when its inputs change.
 */
@Pipe({ name: 'paint', standalone: true })
export class PaintPipe implements PipeTransform {
  transform(pixel: Pixel, painted: boolean): string | null {
    if (!painted) {
      return null;
    }
    burn(PIXEL_COST_MS);
    return pixel.color;
  }
}

interface LayerResult {
  painted: number;
  total: number;
  after: number | null;
}

@Component({
  selector: 'rxa-concurrent-strategies',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RxLet, PaintPipe, DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/cdk/reference/concurrent-strategies"
      source="apps/demos/src/app/features/template/strategies/pixel-priority"
    />

    <h2>Concurrent strategies: pixel priority</h2>
    <p class="text-muted">
      The picture is {{ pixelCount }} pixels, each bound with its own
      <code>*rxLet</code>, and painting one costs {{ pixelCost }} ms. One
      emission paints them all. With a strategy per layer, the house appears
      first and the sky last. With all pixels on <code>normal</code>, they paint
      row by row and the house shows up late.
    </p>

    <div class="card p-3 mb-3">
      <div class="controls">
        <div class="modes" role="group" aria-label="Strategies of the pixels">
          <button
            class="btn btn-sm"
            [class.btn-secondary]="mode() === 'layers'"
            [class.btn-outline-secondary]="mode() !== 'layers'"
            [attr.aria-pressed]="mode() === 'layers'"
            [disabled]="running()"
            (click)="mode.set('layers')"
          >
            A strategy per layer
          </button>
          <button
            class="btn btn-sm"
            [class.btn-secondary]="mode() === 'single'"
            [class.btn-outline-secondary]="mode() !== 'single'"
            [attr.aria-pressed]="mode() === 'single'"
            [disabled]="running()"
            (click)="mode.set('single')"
          >
            All pixels on normal
          </button>
        </div>
        <button
          class="btn btn-primary"
          [disabled]="running()"
          (click)="paint()"
        >
          {{
            running()
              ? 'Painting…'
              : painted()
                ? 'Erase and paint again'
                : 'Paint'
          }}
        </button>
      </div>

      <div class="stage">
        <div
          class="picture"
          #picture
          role="img"
          aria-label="Pixel picture of a house on green hills under the sun"
        >
          @for (pixel of pixels; track pixel.id) {
            <span
              class="px"
              *rxLet="painted$; let painted; strategy: strategyFor(pixel)"
              [attr.data-layer]="pixel.layer"
              [attr.data-painted]="painted ? 1 : 0"
              [style.background]="pixel | paint: painted"
            ></span>
          }
        </div>

        <table class="layers">
          <thead>
            <tr>
              <th scope="col">Layer</th>
              <th scope="col">Strategy</th>
              <th scope="col" class="num">Painted</th>
              <th scope="col" class="num">Done after</th>
            </tr>
          </thead>
          <tbody>
            @for (l of layers; track l.layer) {
              <tr>
                <td>
                  <span class="swatch" [attr.data-layer]="l.layer"></span>
                  {{ l.label }}
                </td>
                <td>
                  <code>{{ mode() === 'layers' ? l.strategy : single }}</code>
                </td>
                <td class="num" [attr.data-count]="l.layer">
                  0 / {{ layerSize(l.layer) }}
                </td>
                <td class="num">
                  @if (results()[l.layer]?.after; as after) {
                    {{ ms(after) }}
                  } @else {
                    <span class="text-muted">–</span>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="picture.component.ts" [code]="exampleCode" />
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
      .stage {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 1rem;
        margin-top: 0.75rem;
        align-items: start;
      }
      @media (min-width: 960px) {
        .stage {
          grid-template-columns: minmax(0, 480px) minmax(0, 1fr);
        }
      }
      .picture {
        display: grid;
        grid-template-columns: repeat(32, minmax(0, 1fr));
        width: 100%;
        max-width: 480px;
        border: 1px solid var(--rxa-border-strong);
        border-radius: var(--rxa-radius-sm);
        overflow: hidden;
        background: var(--rxa-surface-3);
      }
      .px {
        display: block;
        aspect-ratio: 1;
        background: var(--rxa-surface-3);
      }
      .layers {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.85rem;
        font-variant-numeric: tabular-nums;
      }
      .layers th,
      .layers td {
        padding: 0.35rem 0.4rem;
        border-bottom: 1px solid var(--rxa-border);
        text-align: left;
      }
      .layers thead th {
        font-size: 0.75rem;
        font-weight: 600;
        color: var(--rxa-text-muted);
        vertical-align: bottom;
      }
      .layers .num {
        text-align: right;
        white-space: nowrap;
      }
      .layers code {
        padding: 0;
        background: none;
      }
      @media (max-width: 479px) {
        .layers {
          font-size: 0.78rem;
        }
        .layers th,
        .layers td {
          padding: 0.3rem 0.2rem;
        }
      }
      .swatch {
        display: inline-block;
        width: 0.75rem;
        height: 0.75rem;
        margin-right: 0.3rem;
        border-radius: 2px;
        border: 1px solid var(--rxa-border-strong);
        vertical-align: -0.1rem;
      }
      .swatch[data-layer='house'] {
        background: var(--rxa-accent);
      }
      .swatch[data-layer='hills'] {
        background: var(--rxa-success);
      }
      .swatch[data-layer='sun'] {
        background: var(--rxa-warn);
      }
      .swatch[data-layer='sky'] {
        background: var(--rxa-info-bg);
      }
    `,
  ],
})
export class PixelPriorityComponent {
  protected readonly exampleCode = PIXEL_PRIORITY_CODE;
  protected readonly pixels = SCENE;
  protected readonly layers = LAYERS;
  protected readonly single = SINGLE_STRATEGY;
  protected readonly pixelCount = SCENE.length;
  protected readonly pixelCost = PIXEL_COST_MS;

  protected readonly mode = signal<Mode>('layers');
  protected readonly running = signal(false);
  protected readonly painted = signal(false);
  protected readonly results = signal<Partial<Record<Layer, LayerResult>>>({});
  private readonly strategyByLayer = computed(() => {
    const single = this.mode() === 'single';
    return Object.fromEntries(
      LAYERS.map((l) => [l.layer, single ? SINGLE_STRATEGY : l.strategy]),
    ) as Record<Layer, RxStrategyNames<string>>;
  });

  protected readonly painted$ = new BehaviorSubject<boolean>(false);

  private readonly picture =
    viewChild.required<ElementRef<HTMLElement>>('picture');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private start: number | null = null;
  private live: Partial<Record<Layer, LayerResult>> = {};

  constructor() {
    afterNextRender(() => this.watch());
  }

  protected strategyFor(pixel: Pixel): RxStrategyNames<string> {
    return this.strategyByLayer()[pixel.layer];
  }

  protected layerSize(layer: Layer): number {
    return SCENE.filter((p) => p.layer === layer).length;
  }

  protected paint(): void {
    if (this.running()) {
      return;
    }
    this.running.set(true);
    this.results.set({});
    if (this.painted$.value) {
      // Erasing is cheap; wait for it, then paint from a blank picture.
      this.painted$.next(false);
      this.whenErased(() => this.startPainting());
    } else {
      setTimeout(() => this.startPainting());
    }
  }

  protected ms(value: number): string {
    return `${Math.round(value).toLocaleString('en-US')} ms`;
  }

  private startPainting(): void {
    this.live = {};
    this.start = performance.now();
    this.painted$.next(true);
  }

  private whenErased(done: () => void): void {
    const picture = this.picture().nativeElement;
    const check = () => {
      if (picture.querySelector('[data-painted="1"]')) {
        setTimeout(check, 30);
      } else {
        done();
      }
    };
    setTimeout(check, 30);
  }

  /**
   * A requestAnimationFrame loop counts the painted pixels per layer and
   * records when each layer is complete. It writes the counts to the DOM
   * directly, so it never triggers change detection itself.
   */
  private watch(): void {
    const picture = this.picture().nativeElement;
    const host = this.host.nativeElement;
    let rafId = 0;

    const frame = () => {
      const now = performance.now();
      for (const { layer } of LAYERS) {
        const total = this.layerSize(layer);
        const painted = picture.querySelectorAll(
          `.px[data-layer="${layer}"][data-painted="1"]`,
        ).length;
        const cell = host.querySelector<HTMLElement>(`[data-count="${layer}"]`);
        if (cell) {
          cell.textContent = `${painted} / ${total}`;
        }
        if (this.start !== null && painted === total && !this.live[layer]) {
          const result = { painted, total, after: now - this.start };
          this.live[layer] = result;
          this.results.update((results) => ({ ...results, [layer]: result }));
        }
      }
      if (
        this.start !== null &&
        LAYERS.every(({ layer }) => this.live[layer])
      ) {
        this.start = null;
        this.painted.set(true);
        this.running.set(false);
      }
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    this.destroyRef.onDestroy(() => cancelAnimationFrame(rafId));
  }
}
