import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { eventValue, rxActions } from '@rx-angular/state/actions';
import { exhaustMap, map, Observable, tap, timer } from 'rxjs';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const RX_ACTIONS_CODE = `interface MovieActions {
  search: string;
  refresh: void;
}

@Component({
  selector: 'app-movies',
  template: \`
    <input type="search" (input)="actions.search($event)" />
    <button (click)="actions.refresh()">Refresh</button>
  \`,
})
export class MoviesComponent {
  private readonly api = inject(MovieApi);

  // eventValue plucks event.target.value, so search$ emits a string
  readonly actions = rxActions<MovieActions>(({ transforms }) =>
    transforms({ search: eventValue }),
  );

  readonly query = toSignal(this.actions.search$, { initialValue: '' });
  readonly movies = signal<Movie[]>([]);
  readonly loading = signal(false);

  // on* binder: exhaustMap ignores refreshes while a load runs
  private stopRefresh = this.actions.onRefresh(
    (refresh$) =>
      refresh$.pipe(
        tap(() => this.loading.set(true)),
        exhaustMap(() => this.api.load()),
      ),
    (movies) => {
      this.movies.set(movies);
      this.loading.set(false);
    },
  );

  stopEffect() {
    // the binder returned a teardown function
    this.stopRefresh();
  }
}`;

interface MovieActions {
  search: string;
  refresh: void;
}

interface Movie {
  id: number;
  title: string;
  year: number;
}

const MOVIES: Movie[] = [
  { id: 1, title: 'Arrival', year: 2016 },
  { id: 2, title: 'Blade Runner 2049', year: 2017 },
  { id: 3, title: 'Dune', year: 2021 },
  { id: 4, title: 'Interstellar', year: 2014 },
  { id: 5, title: 'Moon', year: 2009 },
  { id: 6, title: 'The Martian', year: 2015 },
];

/** A fake request: answers after 1.2 s. */
function loadMovies(): Observable<Movie[]> {
  return timer(1200).pipe(map(() => MOVIES));
}

/**
 * rxActions: a dispatcher, a stream and an on* binder per key, plus a
 * transform on the search action.
 */
@Component({
  selector: 'rxa-rx-actions-demo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/state/reference/rx-actions"
      source="apps/demos/src/app/features/state/rx-actions"
    />

    <h2>rxActions: dispatch, stream and on*</h2>
    <p class="text-muted">
      A movie list driven by two actions. <code>search</code> has the
      <code>eventValue</code> transform, so the input passes
      <code>$event</code> and <code>search$</code> emits a string.
      <code>refresh</code> is a <code>void</code> action: click it several times
      during a load and only one load runs. Then stop the
      <code>onRefresh</code> effect: <code>refresh()</code> still dispatches,
      but nothing loads.
    </p>

    <div class="card p-3 mb-3">
      <div class="readout">
        <div class="stat">
          <span class="label"><code>refresh$</code> emissions</span>
          <span class="value">{{ dispatched() }}</span>
        </div>
        <div class="stat">
          <span class="label">Loads finished</span>
          <span class="value">{{ loads() }}</span>
        </div>
        <div class="stat">
          <span class="label"><code>onRefresh</code> effect</span>
          <span class="value status" [class.on]="effectBound()">
            {{ effectBound() ? 'bound' : 'stopped' }}
          </span>
        </div>
      </div>

      <div class="controls">
        <div class="group search">
          <label class="caption" for="rx-actions-search">
            Search movies: <code>actions.search($event)</code>
          </label>
          <input
            id="rx-actions-search"
            class="rxa-demo-input"
            type="search"
            placeholder="for example dune"
            (input)="actions.search($event)"
          />
        </div>
        <div class="group">
          <span class="caption"><code>actions.refresh()</code></span>
          <button class="btn btn-primary" (click)="actions.refresh()">
            Refresh
          </button>
        </div>
        <div class="group">
          <span class="caption">
            {{
              effectBound()
                ? 'Call the teardown function'
                : 'Call actions.onRefresh() again'
            }}
          </span>
          @if (effectBound()) {
            <button class="btn btn-outline-danger" (click)="stopEffect()">
              Stop the effect
            </button>
          } @else {
            <button class="btn btn-outline-primary" (click)="bindEffect()">
              Bind it again
            </button>
          }
        </div>
      </div>
    </div>

    <div class="card p-3 mb-3">
      <div class="list-head">
        <h3 class="rxa-demo-section-title mb-0">Movies</h3>
        <span class="text-muted small" aria-live="polite">
          @if (loading()) {
            Loading…
          } @else if (query()) {
            <code>search$</code> emitted "{{ query() }}"
          }
        </span>
      </div>
      @if (movies().length === 0) {
        <p class="text-muted mb-0">Loading movies…</p>
      } @else {
        <ul class="movies">
          @for (movie of shown(); track movie.id) {
            <li>
              <span>{{ movie.title }}</span>
              <span class="year">{{ movie.year }}</span>
            </li>
          } @empty {
            <li class="text-muted">No movie matches "{{ query() }}".</li>
          }
        </ul>
      }
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="movies.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .readout {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.75rem;
        margin-bottom: 1rem;
      }
      .readout > * {
        min-width: 0;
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
      .status.on {
        color: var(--rxa-success);
      }
      .label {
        font-size: 0.8rem;
        color: var(--rxa-text-muted);
      }
      .controls {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: 1rem;
      }
      .group {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 0.35rem;
        min-width: 0;
      }
      .search {
        align-items: stretch;
        flex: 1 1 16rem;
      }
      .caption {
        font-size: 0.8rem;
        color: var(--rxa-text-muted);
      }
      .list-head {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        justify-content: space-between;
        gap: 0.5rem;
        margin-bottom: 0.5rem;
      }
      .movies {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .movies li {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.4rem 0;
        border-bottom: 1px solid var(--rxa-border);
      }
      .movies li:last-child {
        border-bottom: none;
      }
      .year {
        color: var(--rxa-text-muted);
        font-variant-numeric: tabular-nums;
      }
    `,
  ],
})
export class RxActionsComponent {
  protected readonly exampleCode = RX_ACTIONS_CODE;

  protected readonly actions = rxActions<MovieActions>(({ transforms }) =>
    transforms({ search: eventValue }),
  );

  protected readonly query = toSignal(this.actions.search$, {
    initialValue: '',
  });
  protected readonly movies = signal<Movie[]>([]);
  protected readonly loading = signal(false);
  protected readonly shown = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.movies().filter((m) => m.title.toLowerCase().includes(query));
  });

  protected readonly dispatched = toSignal(
    this.actions.refresh$.pipe(map((_, index) => index + 1)),
    { initialValue: 0 },
  );
  protected readonly loads = signal(0);
  protected readonly effectBound = signal(false);

  private stopRefresh: () => void = () => undefined;

  constructor() {
    this.bindEffect();
    this.actions.refresh();
  }

  bindEffect(): void {
    this.stopRefresh = this.actions.onRefresh(
      (refresh$) =>
        refresh$.pipe(
          tap(() => this.loading.set(true)),
          exhaustMap(() => loadMovies()),
        ),
      (movies) => {
        this.movies.set(movies);
        this.loading.set(false);
        this.loads.update((n) => n + 1);
      },
    );
    this.effectBound.set(true);
  }

  stopEffect(): void {
    this.stopRefresh();
    // a load that was running is cancelled with the effect
    this.loading.set(false);
    this.effectBound.set(false);
  }
}
