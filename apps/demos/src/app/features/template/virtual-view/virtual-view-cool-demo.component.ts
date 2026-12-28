import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  Directive,
  effect,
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
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';
import { RemountDirective } from '../../../shared/remount/remount.directive';

interface Movie {
  id: number;
  title: string;
  overview: string;
  poster_path: string;
  release_date: string;
}

interface MovieCard extends Movie {
  key: string;
}

type ContentStrategy = 'normal' | 'low' | 'idle';

interface GridStats {
  content: number;
  placeholder: number;
  elements: number;
}

/** The options the grid reads when it is created. */
@Injectable()
class MovieGridSettings {
  readonly virtual = signal(true);
  /** Main-thread time one card's content costs when it is created. */
  readonly cost = signal(2);
}

/** Blocks the main thread for `ms`, like an expensive component would. */
function burn(ms: number): void {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    // busy wait on purpose
  }
}

/**
 * Makes each card's content as expensive as the "Cost per card" option says,
 * standing in for the charts, ratings and menus of a real card.
 */
@Directive({ selector: '[rxaCardCost]', standalone: true })
class CardCostDirective {
  constructor() {
    burn(inject(MovieGridSettings).cost());
  }
}

/** The movie list repeated until it has `count` cards. */
function movieCards(count: number): MovieCard[] {
  const list = movies as Movie[];
  return Array.from({ length: count }, (_, i) => ({
    ...list[i % list.length],
    key: `card-${i}`,
  }));
}

/**
 * The scroll box of movie cards. With rxVirtualView on, a card renders its
 * poster and text only while it is in view, and a light box otherwise. It
 * reports what it has in the DOM.
 */
@Component({
  selector: 'rxa-movie-grid',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RxVirtualViewObserver,
    RxVirtualView,
    RxVirtualViewContent,
    RxVirtualViewPlaceholder,
    CardCostDirective,
  ],
  providers: [
    // `enabled: false` renders every card's content, as without rxVirtualView
    provideVirtualViewConfig(() => ({
      enabled: inject(MovieGridSettings).virtual(),
    })),
  ],
  template: `
    <div class="grid" rxVirtualViewObserver #grid>
      @for (movie of cards(); track movie.key) {
        <div class="slot" rxVirtualView [contentStrategy]="contentStrategy()">
          <article *rxVirtualViewContent class="movie" rxaCardCost>
            <img
              [src]="'https://image.tmdb.org/t/p/w300' + movie.poster_path"
              [alt]="movie.title"
              loading="lazy"
            />
            <div class="details">
              <h3>{{ movie.title }}</h3>
              <span class="date">{{ movie.release_date }}</span>
              <p>{{ movie.overview }}</p>
            </div>
          </article>
          <div
            *rxVirtualViewPlaceholder
            class="movie placeholder"
            aria-hidden="true"
          >
            <span class="poster-box"></span>
            <span class="title">{{ movie.title }}</span>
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
      .grid {
        height: 440px;
        overflow-y: auto;
        padding: 0.5rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-2);
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
        align-content: start;
        gap: 0.5rem;
      }
      .slot {
        min-width: 0;
      }
      /* content and placeholder share the poster ratio and the details
         height, so swapping them never moves the grid */
      .movie {
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface);
      }
      .movie img {
        width: 100%;
        aspect-ratio: 2 / 3;
        object-fit: cover;
        background: var(--rxa-surface-3);
      }
      .details,
      .placeholder .title {
        box-sizing: border-box;
        height: 6.5rem;
      }
      .details {
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
        overflow: hidden;
        padding: 0.5rem 0.6rem;
        font-size: 0.75rem;
      }
      .details h3 {
        margin: 0;
        font-size: 0.85rem;
        line-height: 1.25;
        color: var(--rxa-text);
      }
      .date {
        color: var(--rxa-text-muted);
      }
      .details p {
        margin: 0;
        overflow: hidden;
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        color: var(--rxa-text-muted);
      }
      .placeholder {
        border-style: dashed;
        background: transparent;
      }
      .poster-box {
        aspect-ratio: 2 / 3;
        background: var(--rxa-surface-3);
      }
      .placeholder .title {
        padding: 0.5rem 0.6rem;
        font-size: 0.85rem;
        font-weight: 600;
        color: var(--rxa-text-muted);
      }
    `,
  ],
})
export class MovieGridComponent {
  readonly count = input.required<number>();
  readonly contentStrategy = input<ContentStrategy>('normal');
  readonly stats = output<GridStats>();

  protected readonly cards = computed(() => movieCards(this.count()));

  private readonly grid = viewChild.required<ElementRef<HTMLElement>>('grid');

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const grid = this.grid().nativeElement;
      let last = '';
      const report = () => {
        const stats: GridStats = {
          content: grid.querySelectorAll('.movie:not(.placeholder)').length,
          placeholder: grid.querySelectorAll('.placeholder').length,
          elements: grid.querySelectorAll('*').length,
        };
        const key = `${stats.content}/${stats.placeholder}/${stats.elements}`;
        if (key !== last) {
          last = key;
          this.stats.emit(stats);
        }
      };
      const mutations = new MutationObserver(report);
      mutations.observe(grid, { childList: true, subtree: true });
      report();
      destroyRef.onDestroy(() => mutations.disconnect());
    });
  }
}

const gridCode = (virtual: boolean, strategy: ContentStrategy) =>
  `${
    virtual
      ? ''
      : `<!-- off: provideVirtualViewConfig({ enabled: false })
     renders every card's content, as without rxVirtualView -->
`
  }<!-- the scroll box: its visible area decides what renders -->
<div class="grid" rxVirtualViewObserver>
  @for (movie of movies; track movie.key) {
    <div class="slot" rxVirtualView${
      strategy === 'normal' ? '' : ` contentStrategy="${strategy}"`
    }>
      <!-- the full card, only while it is in view -->
      <app-movie-card *rxVirtualViewContent [movie]="movie" />
      <!-- a light box of the same size while it is not -->
      <div *rxVirtualViewPlaceholder class="card-placeholder"></div>
    </div>
  }
</div>`;

/**
 * A long grid of movie cards with posters, with rxVirtualView on or off, so
 * the DOM it saves is visible.
 */
@Component({
  selector: 'rxa-virtual-view-movie-grid',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [MovieGridSettings],
  imports: [
    RemountDirective,
    MovieGridComponent,
    CodeHighlightComponent,
    DocsLinkComponent,
  ],
  template: `
    <rxa-docs-link
      docs="packages/template/how-to/render-off-screen-content-lazily"
      source="apps/demos/src/app/features/template/virtual-view/virtual-view-cool-demo.component.ts"
    />

    <h2>rxVirtualView: a movie grid</h2>
    <p class="text-muted">
      A long grid of movie cards with posters. With rxVirtualView on, only the
      cards in the scroll box's view render their poster and text; the others
      show a light box of the same size. Turn it off, or add more cards, and
      compare the counts.
    </p>

    <div class="card p-3 mb-3">
      <div class="controls">
        <div class="group">
          <span class="caption">rxVirtualView</span>
          <div class="btn-group" role="group" aria-label="rxVirtualView">
            @for (option of onOff; track option.value) {
              <button
                class="btn btn-sm"
                [class.btn-secondary]="settings.virtual() === option.value"
                [class.btn-outline-secondary]="
                  settings.virtual() !== option.value
                "
                [attr.aria-pressed]="settings.virtual() === option.value"
                (click)="settings.virtual.set(option.value)"
              >
                {{ option.label }}
              </button>
            }
          </div>
        </div>
        <div class="group">
          <span class="caption">Cards</span>
          <div class="btn-group" role="group" aria-label="Cards">
            @for (option of counts; track option) {
              <button
                class="btn btn-sm"
                [class.btn-secondary]="count() === option"
                [class.btn-outline-secondary]="count() !== option"
                [attr.aria-pressed]="count() === option"
                (click)="count.set(option)"
              >
                {{ option.toLocaleString('en') }}
              </button>
            }
          </div>
        </div>
        <div class="group">
          <span class="caption">Cost per card</span>
          <div class="btn-group" role="group" aria-label="Cost per card">
            @for (option of costs; track option) {
              <button
                class="btn btn-sm"
                [class.btn-secondary]="settings.cost() === option"
                [class.btn-outline-secondary]="settings.cost() !== option"
                [attr.aria-pressed]="settings.cost() === option"
                (click)="settings.cost.set(option)"
              >
                {{ option }} ms
              </button>
            }
          </div>
        </div>
        <div class="group">
          <span class="caption"><code>contentStrategy</code></span>
          <div class="btn-group" role="group" aria-label="contentStrategy">
            @for (option of strategies; track option) {
              <button
                class="btn btn-sm"
                [class.btn-secondary]="strategy() === option"
                [class.btn-outline-secondary]="strategy() !== option"
                [attr.aria-pressed]="strategy() === option"
                [disabled]="!settings.virtual()"
                (click)="strategy.set(option)"
              >
                {{ option }}
              </button>
            }
          </div>
        </div>
        <button class="btn btn-sm btn-primary" (click)="renderAgain()">
          Render again
        </button>
      </div>

      <p class="hint">
        <span class="motion-only">
          The ball is moved by JavaScript on every frame. It
          <strong>freezes</strong> while rendering blocks the main thread. Turn
          rxVirtualView off with 1,200 cards at 2 ms each: every card renders at
          once and the ball stops for seconds. Turn it on: only the cards in
          view pay, and the ball keeps moving.
        </span>
        <span class="reduced-only">
          The frame counter goes up on every frame. It <strong>stops</strong>
          while rendering blocks the main thread. Turn rxVirtualView off with
          1,200 cards at 2 ms each: every card renders at once and the counter
          stops for seconds. Turn it on: only the cards in view pay, and it
          keeps counting.
        </span>
      </p>
      <div class="track" #track>
        <span class="ball" #ball></span>
        <span class="frame-clock" #clock aria-hidden="true"></span>
      </div>

      <dl class="stats" aria-live="polite">
        <div class="stat content">
          <dt>Cards rendered</dt>
          <dd>{{ stats().content.toLocaleString('en') }}</dd>
        </div>
        <div class="stat">
          <dt>Placeholders</dt>
          <dd>{{ stats().placeholder.toLocaleString('en') }}</dd>
        </div>
        <div class="stat">
          <dt>Elements in the grid</dt>
          <dd>{{ stats().elements.toLocaleString('en') }}</dd>
        </div>
        <div class="stat">
          <dt>Frames / s</dt>
          <dd #fps>–</dd>
        </div>
        <div class="stat" [attr.data-verdict]="verdict()">
          <dt>Longest frame, last render</dt>
          <dd>{{ longestLabel() }}</dd>
        </div>
      </dl>

      <p class="summary text-muted">{{ hint() }}</p>

      <ng-container *rxaRemount="gridKey()">
        <rxa-movie-grid
          [count]="count()"
          [contentStrategy]="strategy()"
          (stats)="stats.set($event)"
        />
      </ng-container>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code
        title="movie-grid.component.html"
        lang="angular-html"
        [code]="code()"
      />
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
      .btn-group .btn {
        min-width: 3.25rem;
      }
      .hint {
        margin: 0.75rem 0 0.4rem;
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
      .stats {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
        gap: 0.5rem;
        margin: 0.75rem 0 0.5rem;
      }
      .stat {
        min-width: 0;
        padding: 0.5rem 0.75rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-2);
      }
      .stat dt {
        font-size: 0.72rem;
        font-weight: 500;
        color: var(--rxa-text-muted);
      }
      .stat dd {
        margin: 0;
        font-size: 1.25rem;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: var(--rxa-text);
      }
      .stat.content dd {
        color: var(--rxa-success);
      }
      @media (max-width: 479px) {
        .stats {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .stats .stat:last-child {
          grid-column: 1 / -1;
        }
      }
      .stat[data-verdict='good'] dd {
        color: var(--rxa-success);
      }
      .stat[data-verdict='meh'] dd {
        color: var(--rxa-warn);
      }
      .stat[data-verdict='bad'] dd {
        color: var(--rxa-danger);
      }
      .summary {
        min-height: 2.6em;
        margin-bottom: 0.75rem;
        font-size: 0.85rem;
      }
    `,
  ],
})
export class VirtualViewCoolDemoComponent {
  protected readonly settings = inject(MovieGridSettings);

  protected readonly onOff = [
    { label: 'On', value: true },
    { label: 'Off', value: false },
  ];
  protected readonly counts = [60, 300, 1200];
  protected readonly costs = [0, 2];
  protected readonly strategies: ContentStrategy[] = ['normal', 'low', 'idle'];

  protected readonly count = signal(300);
  protected readonly strategy = signal<ContentStrategy>('normal');
  protected readonly stats = signal<GridStats>({
    content: 0,
    placeholder: 0,
    elements: 0,
  });

  /** Bumped by "Render again" to create the same grid anew. */
  private readonly run = signal(0);

  /** A new grid whenever an option it reads on creation changes. */
  protected readonly gridKey = computed(
    () =>
      `${this.settings.virtual()}-${this.count()}-${this.settings.cost()}-${this.run()}`,
  );

  /**
   * The longest gap between two frames in the 2 s after the last render you
   * started, 'measuring' during those 2 s, and null before the first one.
   */
  protected readonly longestFrame = signal<number | 'measuring' | null>(null);
  protected readonly longestLabel = computed(() => {
    const longest = this.longestFrame();
    return longest === null
      ? '–'
      : longest === 'measuring'
        ? 'measuring…'
        : `${longest.toLocaleString('en')} ms`;
  });
  protected readonly verdict = computed(() => {
    const longest = this.longestFrame();
    return typeof longest !== 'number'
      ? null
      : longest > 100
        ? 'bad'
        : longest > 50
          ? 'meh'
          : 'good';
  });

  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private readonly ball = viewChild.required<ElementRef<HTMLElement>>('ball');
  private readonly clock = viewChild.required<ElementRef<HTMLElement>>('clock');
  private readonly fps = viewChild.required<ElementRef<HTMLElement>>('fps');

  private readonly destroyRef = inject(DestroyRef);

  /** The render being measured, if any. */
  private measuring: { start: number; longest: number } | null = null;

  constructor() {
    // every grid after the first starts a measurement; the first one renders
    // with the whole app, which would blur the number
    let first = true;
    effect(() => {
      this.gridKey();
      if (first) {
        first = false;
        return;
      }
      this.measuring = { start: performance.now(), longest: 0 };
      this.longestFrame.set('measuring');
    });
    afterNextRender(() => this.animate());
  }

  protected renderAgain(): void {
    this.run.update((run) => run + 1);
  }

  /**
   * One requestAnimationFrame loop moves the ball, counts the frames per
   * second and measures the frames after a render. It writes to the DOM
   * directly, so it never needs change detection itself.
   */
  private animate(): void {
    const track = this.track().nativeElement;
    const ball = this.ball().nativeElement;
    const clock = this.clock().nativeElement;
    const fps = this.fps().nativeElement;
    let last = performance.now();
    let frames = 0;
    let fpsFrames = 0;
    let fpsSince = last;
    let rafId = 0;

    const frame = () => {
      const now = performance.now();
      const measuring = this.measuring;
      if (measuring) {
        measuring.longest = Math.max(
          measuring.longest,
          now - Math.max(last, measuring.start),
        );
        if (now - measuring.start >= 2000) {
          this.measuring = null;
          this.longestFrame.set(Math.round(measuring.longest));
        }
      }
      last = now;

      // a ping-pong between both ends of the track, two seconds per lap
      const phase = (now % 2000) / 1000;
      const progress = phase < 1 ? phase : 2 - phase;
      const room = track.clientWidth - ball.offsetWidth - 6;
      ball.style.transform = `translateX(${progress * room}px)`;
      clock.textContent = `frame ${++frames}`;

      fpsFrames++;
      if (now - fpsSince >= 500) {
        fps.textContent = String(
          Math.round((fpsFrames * 1000) / (now - fpsSince)),
        );
        fpsFrames = 0;
        fpsSince = now;
      }
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    this.destroyRef.onDestroy(() => cancelAnimationFrame(rafId));
  }

  protected readonly hint = computed(() =>
    this.settings.virtual()
      ? `Only the cards near the scroll box's view have content. Scroll fast with contentStrategy "idle" to see the light boxes before the posters arrive.`
      : `All ${this.count().toLocaleString('en')} cards render their poster and text, even the ones far below the view. Compare the elements with rxVirtualView on.`,
  );

  protected readonly code = computed(() =>
    gridCode(this.settings.virtual(), this.strategy()),
  );
}

const movies = [
  {
    adult: false,
    backdrop_path: '/bQXAqRx2Fgc46uCVWgoPz5L5Dtr.jpg',
    genre_ids: [28, 14, 878],
    id: 436270,
    original_language: 'en',
    original_title: 'Black Adam',
    overview:
      'Nearly 5,000 years after he was bestowed with the almighty powers of the Egyptian gods—and imprisoned just as quickly—Black Adam is freed from his earthly tomb, ready to unleash his unique form of justice on the modern world.',
    popularity: 6579.615,
    poster_path: '/pFlaoHTZeyNkG83vxsAJiGzfSsa.jpg',
    release_date: '2022-10-19',
    title: 'Black Adam',
    video: false,
    vote_average: 7.3,
    vote_count: 2508,
  },
  {
    adult: false,
    backdrop_path: '/7zQJYV02yehWrQN6NjKsBorqUUS.jpg',
    genre_ids: [28, 18, 36],
    id: 724495,
    original_language: 'en',
    original_title: 'The Woman King',
    overview:
      'The story of the Agojie, the all-female unit of warriors who protected the African Kingdom of Dahomey in the 1800s with skills and a fierceness unlike anything the world has ever seen, and General Nanisca as she trains the next generation of recruits and readies them for battle against an enemy determined to destroy their way of life.',
    popularity: 3881.892,
    poster_path: '/438QXt1E3WJWb3PqNniK0tAE5c1.jpg',
    release_date: '2022-09-15',
    title: 'The Woman King',
    video: false,
    vote_average: 7.9,
    vote_count: 615,
  },
  {
    adult: false,
    backdrop_path: '/au4HUSWDRadIcl9CqySlw1kJMfo.jpg',
    genre_ids: [80, 28, 53],
    id: 829799,
    original_language: 'en',
    original_title: 'Paradise City',
    overview:
      'Renegade bounty hunter Ryan Swan must carve his way through the Hawaiian crime world to wreak vengeance on the kingpin who murdered his father.',
    popularity: 1796.896,
    poster_path: '/xdmmd437QdjcCls8yCQxrH5YYM4.jpg',
    release_date: '2022-11-11',
    title: 'Paradise City',
    video: false,
    vote_average: 6.3,
    vote_count: 40,
  },
  {
    adult: false,
    backdrop_path: '/sUuzl04qNIYsnwCLQpZ2RSvXA1V.jpg',
    genre_ids: [35, 28, 53],
    id: 792775,
    original_language: 'is',
    original_title: 'Leynilögga',
    overview:
      "When Bússi, Iceland's toughest cop, is forced to work with a new partner to solve a series of bank robberies, the pressure to close the case as soon as possible proves too much for him.",
    popularity: 1405.479,
    poster_path: '/jnWyZsaCl3Ke6u6ReSmBRO8S1rX.jpg',
    release_date: '2022-05-23',
    title: 'Cop Secret',
    video: false,
    vote_average: 6.3,
    vote_count: 33,
  },
  {
    adult: false,
    backdrop_path: '/kmzppWh7ljL6K9fXW72bPN3gKwu.jpg',
    genre_ids: [14, 28, 35, 80],
    id: 1013860,
    original_language: 'en',
    original_title: 'R.I.P.D. 2: Rise of the Damned',
    overview:
      'When Sheriff Roy Pulsipher finds himself in the afterlife, he joins a special police force and returns to Earth to save humanity from the undead.',
    popularity: 2530.599,
    poster_path: '/g4yJTzMtOBUTAR2Qnmj8TYIcFVq.jpg',
    release_date: '2022-11-15',
    title: 'R.I.P.D. 2: Rise of the Damned',
    video: false,
    vote_average: 6.7,
    vote_count: 207,
  },
  {
    adult: false,
    backdrop_path: '/707thQazLJiYLBhCrZlRoV05NNL.jpg',
    genre_ids: [28, 18, 53],
    id: 948276,
    original_language: 'fr',
    original_title: 'Balle perdue 2',
    overview:
      'Having cleared his name, genius mechanic Lino has only one goal in mind: getting revenge on the corrupt cops who killed his brother and his mentor.',
    popularity: 1277.701,
    poster_path: '/uAeZI1JJbLPq7Bu5dziH7emHeu7.jpg',
    release_date: '2022-11-10',
    title: 'Lost Bullet 2',
    video: false,
    vote_average: 6.6,
    vote_count: 148,
  },
  {
    adult: false,
    backdrop_path: '/90ZZIoWQLLEXSVm0ik3eEQBinul.jpg',
    genre_ids: [28, 27, 53],
    id: 988233,
    original_language: 'en',
    original_title: 'Hex',
    overview:
      'Following a mysterious disappearance on a jump, a group of skydivers experience paranormal occurrences that leave them fighting for their lives.',
    popularity: 1977.125,
    poster_path: '/xFJHb43ZAnnuiDztxZYsmyopweb.jpg',
    release_date: '2022-11-01',
    title: 'Hex',
    video: false,
    vote_average: 5.1,
    vote_count: 13,
  },
  {
    adult: false,
    backdrop_path: '/jCY35GkjwWUmoPO9EV1lWL6kuyj.jpg',
    genre_ids: [28, 12, 53],
    id: 855440,
    original_language: 'es',
    original_title: 'Polar',
    overview:
      'MG, a policewoman who has been expelled from the Corps due to the problems with alcohol and drugs that she has had since the loss of her son, receives a call from a man asking her to look for Macarena Gómez, a popular TV actress.',
    popularity: 1881.197,
    poster_path: '/efuKHH9LqBZB67AS87kprLgaYO8.jpg',
    release_date: '2022-10-26',
    title: 'Polar',
    video: false,
    vote_average: 7.5,
    vote_count: 2,
  },
  {
    adult: false,
    backdrop_path: '/vmDa8HijINCAFYKqsMz0YM3sVyE.jpg',
    genre_ids: [80, 28, 53],
    id: 747803,
    original_language: 'en',
    original_title: 'One Way',
    overview:
      'On the run with a bag full of cash after a robbing his former crime boss—and a potentially fatal wound—Freddy slips onto a bus headed into the unrelenting California desert. With his life slipping through his fingers, Freddy is left with very few choices to survive.',
    popularity: 1875.044,
    poster_path: '/uQCxOziq79P3wDsRwQhhkhQyDsJ.jpg',
    release_date: '2022-09-02',
    title: 'One Way',
    video: false,
    vote_average: 6.5,
    vote_count: 22,
  },
  {
    adult: false,
    backdrop_path: '/8Tr79lfoCkOYRg8SYwWit4OoQLi.jpg',
    genre_ids: [878, 28],
    id: 872177,
    original_language: 'en',
    original_title: 'Corrective Measures',
    overview:
      "Set in San Tiburon, the world's most dangerous maximum-security penitentiary and home to the world's most treacherous superpowered criminals, where tensions among the inmates and staff heighten, leading to anarchy that engulfs the prison and order is turned upside down.",
    popularity: 1196.661,
    poster_path: '/aHFq9NMhavOL0jtQvmHQ1c5e0ya.jpg',
    release_date: '2022-04-29',
    title: 'Corrective Measures',
    video: false,
    vote_average: 5.1,
    vote_count: 35,
  },
  {
    adult: false,
    backdrop_path: '/sP1ShE4BGLkHSRqG9ZeGHg6C76t.jpg',
    genre_ids: [53, 80],
    id: 934641,
    original_language: 'en',
    original_title: 'The Minute You Wake Up Dead',
    overview:
      'A stockbroker in a small southern town gets embroiled in an insurance scam with a next-door neighbor that leads to multiple murders when a host of other people want in on the plot. Sheriff Thurmond Fowler, the by-the-book town sheriff for over four decades, works earnestly to try and unravel the town’s mystery and winds up getting more than he bargained for.',
    popularity: 1785.183,
    poster_path: '/pUPwTbnAqfm95BZjNBnMMf39ChT.jpg',
    release_date: '2022-11-04',
    title: 'The Minute You Wake Up Dead',
    video: false,
    vote_average: 4.9,
    vote_count: 21,
  },
  {
    adult: false,
    backdrop_path: '/rfnmMYuZ6EKOBvQLp2wqP21v7sI.jpg',
    genre_ids: [35, 878, 12],
    id: 774752,
    original_language: 'en',
    original_title: 'The Guardians of the Galaxy Holiday Special',
    overview:
      'On a mission to make Christmas unforgettable for Quill, the Guardians head to Earth in search of the perfect present.',
    popularity: 1329.347,
    poster_path: '/8dqXyslZ2hv49Oiob9UjlGSHSTR.jpg',
    release_date: '2022-11-25',
    title: 'The Guardians of the Galaxy Holiday Special',
    video: false,
    vote_average: 7.5,
    vote_count: 607,
  },
  {
    adult: false,
    backdrop_path: '/xDMIl84Qo5Tsu62c9DGWhmPI67A.jpg',
    genre_ids: [28, 12, 878],
    id: 505642,
    original_language: 'en',
    original_title: 'Black Panther: Wakanda Forever',
    overview:
      'Queen Ramonda, Shuri, M’Baku, Okoye and the Dora Milaje fight to protect their nation from intervening world powers in the wake of King T’Challa’s death. As the Wakandans strive to embrace their next chapter, the heroes must band together with the help of War Dog Nakia and Everett Ross and forge a new path for the kingdom of Wakanda.',
    popularity: 1798.687,
    poster_path: '/ps2oKfhY6DL3alynlSqY97gHSsg.jpg',
    release_date: '2022-11-09',
    title: 'Black Panther: Wakanda Forever',
    video: false,
    vote_average: 7.5,
    vote_count: 1213,
  },
  {
    adult: false,
    backdrop_path: '/c1bz69r0v065TGFA5nqBiKzPDys.jpg',
    genre_ids: [35, 10751, 10402],
    id: 830784,
    original_language: 'en',
    original_title: 'Lyle, Lyle, Crocodile',
    overview:
      'When the Primm family moves to New York City, their young son Josh struggles to adapt to his new school and new friends. All of that changes when he discovers Lyle — a singing crocodile who loves baths, caviar and great music — living in the attic of his new home. But when Lyle’s existence is threatened by evil neighbor Mr. Grumps, the Primms must band together to show the world that family can come from the most unexpected places.',
    popularity: 1131.919,
    poster_path: '/irIS5Tn3TXjNi1R9BpWvGAN4CZ1.jpg',
    release_date: '2022-10-07',
    title: 'Lyle, Lyle, Crocodile',
    video: false,
    vote_average: 7.8,
    vote_count: 137,
  },
  {
    adult: false,
    backdrop_path: '/kpUre8wWSXn3D5RhrMttBZa6w1v.jpg',
    genre_ids: [35, 10751, 14],
    id: 338958,
    original_language: 'en',
    original_title: 'Disenchanted',
    overview:
      'Disillusioned with life in the city, feeling out of place in suburbia, and frustrated that her happily ever after hasn’t been so easy to find, Giselle turns to the magic of Andalasia for help. Accidentally transforming the entire town into a real-life fairy tale and placing her family’s future happiness in jeopardy, she must race against time to reverse the spell and determine what happily ever after truly means to her and her family.',
    popularity: 1120.736,
    poster_path: '/4x3pt6hoLblBeHebUa4OyiVXFiM.jpg',
    release_date: '2022-11-16',
    title: 'Disenchanted',
    video: false,
    vote_average: 7.3,
    vote_count: 492,
  },
  {
    adult: false,
    backdrop_path: '/olPXihyFeeNvnaD6IOBltgIV1FU.jpg',
    genre_ids: [27, 9648, 53],
    id: 882598,
    original_language: 'en',
    original_title: 'Smile',
    overview:
      "After witnessing a bizarre, traumatic incident involving a patient, Dr. Rose Cotter starts experiencing frightening occurrences that she can't explain. As an overwhelming terror begins taking over her life, Rose must confront her troubling past in order to survive and escape her horrifying new reality.",
    popularity: 1120.904,
    poster_path: '/aPqcQwu4VGEewPhagWNncDbJ9Xp.jpg',
    release_date: '2022-09-23',
    title: 'Smile',
    video: false,
    vote_average: 6.8,
    vote_count: 1043,
  },
  {
    adult: false,
    backdrop_path: '/5aSvzECXrtABcIh7fZYkH2K6ttC.jpg',
    genre_ids: [28, 53, 80],
    id: 972313,
    original_language: 'en',
    original_title: 'Blowback',
    overview:
      "When a master thief is sabotaged during a bank heist and left for dead, he seeks revenge on his former crew one target at a time. Now, with the cops and the mob closing in, he's in the race of his life to reclaim an untold fortune in cryptocurrency from those who double-crossed him.",
    popularity: 1324.392,
    poster_path: '/fHQHC32dhom8u0OxC2hs2gYQh0M.jpg',
    release_date: '2022-06-17',
    title: 'Blowback',
    video: false,
    vote_average: 6,
    vote_count: 21,
  },
  {
    adult: false,
    backdrop_path: null,
    genre_ids: [10749],
    id: 485470,
    original_language: 'ko',
    original_title: '착한 형수2',
    overview:
      "If you give it once, a good brother-in-law who gives everything generously will come!  At the house of her girlfriend Jin-kyung, who lives with pumice stone, her brother and his wife suddenly visit and the four of them live together. At first, Kyung-seok, who was burdened by his girlfriend's brother, began to keep his eyes on his wife, Yeon-su. A bold brother-in-law who walks around in no-bra and panties without hesitation even at his sister-in-law's house. Besides, from a certain moment, he starts to send a hand of temptation to Pyeong-seok first...",
    popularity: 545.569,
    poster_path: '/3pEs4hmeHvTAsmx09whEaPDOQpq.jpg',
    release_date: '2017-10-08',
    title: 'Nice Sister-In-Law 2',
    video: false,
    vote_average: 6,
    vote_count: 2,
  },
  {
    adult: false,
    backdrop_path: '/eyiSLRh44SKKWIJ6bxWq8z1sscB.jpg',
    genre_ids: [53, 27, 80],
    id: 899294,
    original_language: 'en',
    original_title: 'Frank and Penelope',
    overview:
      'A tale of love and violence when a man on his emotional last legs finds a savior seductively dancing in a run-down strip club. And a life most certainly headed off a cliff suddenly becomes redirected - as everything is now worth dying for.',
    popularity: 879.196,
    poster_path: '/5NpXoAi3nEQkEgLO09nmotPfyNa.jpg',
    release_date: '2022-06-03',
    title: 'Frank and Penelope',
    video: false,
    vote_average: 7.8,
    vote_count: 44,
  },
  {
    adult: false,
    backdrop_path: '/yNib9QAiyaopUJbaayKQ2xK7mYf.jpg',
    genre_ids: [18, 28, 10752],
    id: 966220,
    original_language: 'uk',
    original_title: 'Снайпер. Білий ворон',
    overview:
      'Mykola is an eccentric pacifist who wants to be useful to humanity. When the war begins at Donbass, Mykola’s naive world is collapsing as the militants kill his pregnant wife and burn his home to the ground. Recovered, he makes a cardinal decision and gets enlisted in a sniper company. Having met his wife’s killers, he emotionally breaks down and arranges “sniper terror” for the enemy. He’s saved from a senseless death by his instructor who himself gets mortally wounded. The death of a friend leaves a “scar” and Mykola is ready to sacrifice his life.',
    popularity: 960.86,
    poster_path: '/lZOODJzwuQo0etJJyBBZJOSdZcW.jpg',
    release_date: '2022-05-03',
    title: 'Sniper: The White Raven',
    video: false,
    vote_average: 7.7,
    vote_count: 146,
  },
];
