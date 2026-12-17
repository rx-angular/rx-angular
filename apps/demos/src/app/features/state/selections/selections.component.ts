import {
  ChangeDetectionStrategy,
  Component,
  signal,
  WritableSignal,
} from '@angular/core';
import { rxState } from '@rx-angular/state';
import { rxEffects } from '@rx-angular/state/effects';
import {
  distinctUntilSomeChanged,
  KeyCompareMap,
  select,
  selectSlice,
  stateful,
} from '@rx-angular/state/selections';
import { map, Observable } from 'rxjs';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';

interface User {
  firstName: string;
  lastName: string;
}

interface DemoState {
  user: User;
  theme: 'light' | 'dark';
  ticks: number;
}

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const SELECTIONS_CODE = `const state = rxState<DemoState>(({ set }) =>
  set({
    user: { firstName: 'Ada', lastName: 'Lovelace' },
    theme: 'light',
    ticks: 0,
  }),
);

// A KeyCompareMap: one CompareFn per key, here users compared by value.
const byValue: KeyCompareMap<DemoState> = {
  user: (a, b) => a.firstName === b.firstName && a.lastName === b.lastName,
};

// The whole state, replayed to late subscribers. state.$ is not replayed:
// a subscriber only sees the changes made after it subscribed.
const state$ = state.select();

// No selection operator: every state change.
const plain$ = state$.pipe(map((s) => s.user));

// select: distinct by reference, cached, skips undefined.
const selected$ = state$.pipe(select('user'));

// selectSlice: the picked keys, distinct by the compare map.
const slice$ = state$.pipe(selectSlice(['user'], byValue));

// distinctUntilSomeChanged: the whole state, when one of the keys changed.
const someChanged$ = state$.pipe(distinctUntilSomeChanged(['theme']));

// stateful: distinct, defined and replayed, around any operators.
const theme$ = state$.pipe(stateful(map((s) => s.theme)));`;

/** One selection pipeline and how often it emitted. */
interface Selection {
  name: string;
  operator: string;
  description: string;
  emissions: WritableSignal<number>;
  last: WritableSignal<string>;
  /** The change (see `change`) on which it last emitted. */
  emittedOn: WritableSignal<number>;
}

const SELECTIONS: Omit<Selection, 'emissions' | 'last' | 'emittedOn'>[] = [
  {
    name: 'plain',
    operator: 'map((s) => s.user)',
    description: 'No selection operator: emits on every state change.',
  },
  {
    name: 'selected',
    operator: "select('user')",
    description:
      'Emits when the user object changes by reference, even with equal values.',
  },
  {
    name: 'slice',
    operator: "selectSlice(['user'], byValue)",
    description:
      'Emits only when the user changes by value, thanks to the KeyCompareMap.',
  },
  {
    name: 'someChanged',
    operator: "distinctUntilSomeChanged(['theme'])",
    description: 'Emits the whole state, only when the theme changed.',
  },
  {
    name: 'theme',
    operator: 'stateful(map((s) => s.theme))',
    description: 'Emits distinct, defined theme values and replays the last.',
  },
];

const NAMES: User[] = [
  { firstName: 'Ada', lastName: 'Lovelace' },
  { firstName: 'Grace', lastName: 'Hopper' },
  { firstName: 'Margaret', lastName: 'Hamilton' },
];

@Component({
  selector: 'rxa-selections-demo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/state/reference/selections"
      source="apps/demos/src/app/features/state/selections"
    />

    <h2>Selections: which subscriptions emit</h2>
    <p class="text-muted">
      Five subscriptions read the same <code>rxState</code>, each through a
      different operator from <code>&#64;rx-angular/state/selections</code>.
      Make a change below: each card shows whether its pipeline emitted for that
      change, and how often it emitted in total.
    </p>

    <div class="card p-3 mb-3">
      <div class="readout">
        <div class="stat">
          <span class="label"><code>user</code></span>
          <span class="value">{{ userName() }}</span>
        </div>
        <div class="stat">
          <span class="label"><code>theme</code></span>
          <span class="value">{{ theme() }}</span>
        </div>
        <div class="stat">
          <span class="label"><code>ticks</code></span>
          <span class="value">{{ ticks() }}</span>
        </div>
      </div>

      <div class="rxa-demo-controls">
        <button class="btn btn-outline-primary" (click)="tick()">
          Change ticks only
        </button>
        <button class="btn btn-outline-primary" (click)="renameSame()">
          Same name, new object
        </button>
        <button class="btn btn-outline-primary" (click)="rename()">
          Rename the user
        </button>
        <button class="btn btn-outline-primary" (click)="toggleTheme()">
          Toggle the theme
        </button>
        <button class="btn btn-outline-secondary" (click)="reset()">
          Reset counts
        </button>
      </div>
      <p class="text-muted small mb-0 mt-2" aria-live="polite">
        @if (lastChange()) {
          Last change: <b>{{ lastChange() }}</b
          >.
        } @else {
          Each subscription emitted once when it subscribed.
        }
      </p>
    </div>

    <div class="selections">
      @for (selection of selections; track selection.name) {
        <article class="card p-3 selection">
          <header class="selection__head">
            <code>{{ selection.operator }}</code>
            @if (change() > 0) {
              @if (selection.emittedOn() === change()) {
                <span class="badge bg-success">emitted</span>
              } @else {
                <span class="badge">skipped</span>
              }
            }
          </header>
          <p class="mb-2">{{ selection.description }}</p>
          <div class="selection__foot">
            <span class="text-muted small"
              >Last value: {{ selection.last() }}</span
            >
            <span class="count">
              <span class="count__value">{{ selection.emissions() }}</span>
              <span class="text-muted small">
                {{ selection.emissions() === 1 ? 'emission' : 'emissions' }}
              </span>
            </span>
          </div>
        </article>
      }
    </div>
    <p class="text-muted small">
      These operators are for RxJS pipelines. To read state in a template,
      prefer <code>state.signal()</code> and <code>computed()</code>.
    </p>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="selections.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .readout {
        display: grid;
        grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr);
        gap: 0.5rem;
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
        font-size: 1.15rem;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: var(--rxa-text);
        overflow-wrap: break-word;
      }
      .label {
        font-size: 0.8rem;
        color: var(--rxa-text-muted);
      }
      .selections {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
        gap: 0.75rem;
        margin-bottom: 0.75rem;
      }
      .selections > * {
        min-width: 0;
      }
      .selection {
        display: flex;
        flex-direction: column;
      }
      .selection__head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 0.5rem;
        margin-bottom: 0.5rem;
      }
      .selection__head code {
        overflow-wrap: anywhere;
      }
      .selection__head .badge {
        flex: none;
      }
      .selection__foot {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        justify-content: space-between;
        gap: 0.5rem;
        margin-top: auto;
      }
      .count {
        display: inline-flex;
        align-items: baseline;
        gap: 0.35rem;
      }
      .count__value {
        font-size: 1.5rem;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: var(--rxa-text);
      }
    `,
  ],
})
export class SelectionsComponent {
  protected readonly exampleCode = SELECTIONS_CODE;

  private readonly state = rxState<DemoState>(({ set }) =>
    set({
      user: { firstName: 'Ada', lastName: 'Lovelace' },
      theme: 'light',
      ticks: 0,
    }),
  );

  protected readonly userName = this.state.computed((s) => fullName(s.user()));
  protected readonly theme = this.state.signal('theme');
  protected readonly ticks = this.state.signal('ticks');

  /** Counts the changes made with the buttons; 0 is the initial state. */
  protected readonly change = signal(0);
  protected readonly lastChange = signal('');

  protected readonly selections: Selection[] = SELECTIONS.map((s) => ({
    ...s,
    emissions: signal(0),
    last: signal('none'),
    emittedOn: signal(-1),
  }));

  constructor() {
    const byValue: KeyCompareMap<DemoState> = {
      user: (a, b) => a.firstName === b.firstName && a.lastName === b.lastName,
    };
    // select() replays the current state; state.$ would not.
    const $ = this.state.select();

    const pipelines: Record<string, Observable<string>> = {
      plain: $.pipe(map((s) => fullName(s.user))),
      selected: $.pipe(select('user'), map(fullName)),
      slice: $.pipe(
        selectSlice(['user'], byValue),
        map((s) => fullName(s.user)),
      ),
      someChanged: $.pipe(
        distinctUntilSomeChanged(['theme']),
        map((s) => `the state, theme ${s.theme}`),
      ),
      theme: $.pipe(stateful(map((s) => s.theme))),
    };

    rxEffects(({ register }) => {
      for (const selection of this.selections) {
        register(pipelines[selection.name], (value) => {
          selection.emissions.update((n) => n + 1);
          selection.last.set(value);
          selection.emittedOn.set(this.change());
        });
      }
    });
  }

  tick(): void {
    this.markChange('ticks changed, user and theme did not');
    this.state.set('ticks', (s) => s.ticks + 1);
  }

  renameSame(): void {
    this.markChange('a new user object with the same name');
    this.state.set('user', (s) => ({ ...s.user }));
  }

  rename(): void {
    this.markChange('the user got a new name');
    this.state.set('user', (s) => {
      const index = NAMES.findIndex((n) => n.firstName === s.user.firstName);
      return NAMES[(index + 1) % NAMES.length];
    });
  }

  toggleTheme(): void {
    this.markChange('the theme changed');
    this.state.set('theme', (s) => (s.theme === 'light' ? 'dark' : 'light'));
  }

  reset(): void {
    this.change.set(0);
    this.lastChange.set('');
    for (const selection of this.selections) {
      selection.emissions.set(0);
      selection.emittedOn.set(-1);
    }
  }

  private markChange(description: string): void {
    this.change.update((n) => n + 1);
    this.lastChange.set(description);
  }
}

function fullName(user: User): string {
  return `${user.firstName} ${user.lastName}`;
}
