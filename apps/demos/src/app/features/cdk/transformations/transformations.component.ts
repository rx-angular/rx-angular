import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  deleteProp,
  dictionaryToArray,
  extract,
  insert,
  patch,
  remove,
  setProp,
  slice,
  toDictionary,
  toggle,
  update,
  upsert,
} from '@rx-angular/cdk/transformations';
import { DocsLinkComponent } from '../../../shared/docs-link/docs-link.component';
import { RemountDirective } from '../../../shared/remount/remount.directive';

interface User {
  id: number;
  name: string;
  active: boolean;
}

interface Settings {
  theme: string;
  fontSize: number;
  darkMode: boolean;
  beta?: boolean;
}

type Source = 'users' | 'settings' | 'usersById';

const SOURCE_NAMES: Record<Source, string> = {
  users: 'users',
  settings: 'settings',
  usersById: 'usersById',
};

const INITIAL: Record<Source, unknown> = {
  users: [
    { id: 1, name: 'Ada', active: true },
    { id: 2, name: 'Linus', active: false },
    { id: 3, name: 'Grace', active: true },
  ] satisfies User[],
  settings: {
    theme: 'light',
    fontSize: 14,
    darkMode: false,
    beta: true,
  } satisfies Settings,
  usersById: {
    1: { id: 1, name: 'Ada', active: true },
    2: { id: 2, name: 'Linus', active: false },
  } satisfies Record<number, User>,
};

/** One call of a helper, as a button: the code it shows and what it runs. */
interface Operation {
  label: string;
  code: (source: string) => string;
  run: (value: never) => unknown;
}

interface Helper {
  name: string;
  /** What the helper does, in one sentence. */
  summary: string;
  source: Source;
  /**
   * Whether the result replaces the source, as an update in state would:
   * then each click builds on the last one. A projection (extract, slice…)
   * leaves the source as it is.
   */
  updatesSource: boolean;
  operations: Operation[];
}

const ARRAY_HELPERS = [
  'insert',
  'update',
  'upsert',
  'remove',
  'extract',
  'toDictionary',
] as const;
const OBJECT_HELPERS = [
  'patch',
  'setProp',
  'deleteProp',
  'toggle',
  'slice',
  'dictionaryToArray',
] as const;
type HelperName =
  | (typeof ARRAY_HELPERS)[number]
  | (typeof OBJECT_HELPERS)[number];

const HELPERS: Record<HelperName, Helper> = {
  insert: {
    name: 'insert',
    summary: 'Adds one item or several items to the end of an array.',
    source: 'users',
    updatesSource: true,
    operations: [
      {
        label: 'Insert one',
        code: (s) => `insert(${s}, { id: 4, name: 'Alan', active: true })`,
        run: (users: User[]) =>
          insert(users, { id: 4, name: 'Alan', active: true }),
      },
      {
        label: 'Insert two',
        code: (s) =>
          `insert(${s}, [\n  { id: 5, name: 'Barbara', active: true },\n  { id: 6, name: 'Edsger', active: false },\n])`,
        run: (users: User[]) =>
          insert(users, [
            { id: 5, name: 'Barbara', active: true },
            { id: 6, name: 'Edsger', active: false },
          ]),
      },
    ],
  },
  update: {
    name: 'update',
    summary:
      'Merges changes into the items that match by a key; items without a match are left out.',
    source: 'users',
    updatesSource: true,
    operations: [
      {
        label: 'Rename id 1',
        code: (s) => `update(${s}, { id: 1, name: 'Ada Lovelace' }, 'id')`,
        run: (users: User[]) =>
          update(users, { id: 1, name: 'Ada Lovelace' }, 'id'),
      },
      {
        label: 'Activate id 2 and 9',
        code: (s) =>
          `// id 9 has no match, so nothing is added\nupdate(\n  ${s},\n  [\n    { id: 2, active: true },\n    { id: 9, active: true },\n  ],\n  'id',\n)`,
        run: (users: User[]) =>
          update(
            users,
            [
              { id: 2, active: true },
              { id: 9, active: true },
            ],
            'id',
          ),
      },
    ],
  },
  upsert: {
    name: 'upsert',
    summary:
      'Updates the items that match by a key and inserts the ones that have no match.',
    source: 'users',
    updatesSource: true,
    operations: [
      {
        label: 'Update id 2, add id 9',
        code: (s) =>
          `upsert(\n  ${s},\n  [\n    { id: 2, name: 'Linus Torvalds' }, // matched: updated\n    { id: 9, name: 'Margaret', active: true }, // new: inserted\n  ],\n  'id',\n)`,
        run: (users: User[]) =>
          upsert(
            users,
            [
              { id: 2, name: 'Linus Torvalds' },
              { id: 9, name: 'Margaret', active: true },
            ],
            'id',
          ),
      },
    ],
  },
  remove: {
    name: 'remove',
    summary: 'Drops the items that match by a key, or by identity.',
    source: 'users',
    updatesSource: true,
    operations: [
      {
        label: 'Remove id 2',
        code: (s) => `remove(${s}, { id: 2 }, 'id')`,
        run: (users: User[]) => remove(users, { id: 2 }, 'id'),
      },
      {
        label: 'Remove by name',
        code: (s) => `remove(${s}, { name: 'Grace' }, 'name')`,
        run: (users: User[]) => remove(users, { name: 'Grace' }, 'name'),
      },
    ],
  },
  extract: {
    name: 'extract',
    summary:
      'Builds a new array of objects that keep only the given keys of each item.',
    source: 'users',
    updatesSource: false,
    operations: [
      {
        label: 'Keep name',
        code: (s) => `extract(${s}, 'name')`,
        run: (users: User[]) => extract(users, 'name'),
      },
      {
        label: 'Keep id and name',
        code: (s) => `extract(${s}, ['id', 'name'])`,
        run: (users: User[]) => extract(users, ['id', 'name']),
      },
    ],
  },
  toDictionary: {
    name: 'toDictionary',
    summary:
      'Turns an array into an object keyed by a property, or by what a function returns.',
    source: 'users',
    updatesSource: false,
    operations: [
      {
        label: 'Key by id',
        code: (s) => `toDictionary(${s}, 'id')`,
        run: (users: User[]) => toDictionary(users, 'id'),
      },
      {
        label: 'Key by a function',
        code: (s) => `toDictionary(${s}, (user) => user.name.toLowerCase())`,
        run: (users: User[]) =>
          toDictionary(users, (user) => user.name.toLowerCase()),
      },
    ],
  },
  patch: {
    name: 'patch',
    summary: 'Merges a partial object into an object.',
    source: 'settings',
    updatesSource: true,
    operations: [
      {
        label: 'Patch theme and font size',
        code: (s) => `patch(${s}, { theme: 'solarized', fontSize: 16 })`,
        run: (settings: Settings) =>
          patch(settings, { theme: 'solarized', fontSize: 16 }),
      },
    ],
  },
  setProp: {
    name: 'setProp',
    summary: 'Sets one key of an object, typed by that key.',
    source: 'settings',
    updatesSource: true,
    operations: [
      {
        label: 'Increase font size',
        code: (s) => `setProp(${s}, 'fontSize', ${s}.fontSize + 1)`,
        run: (settings: Settings) =>
          setProp(settings, 'fontSize', settings.fontSize + 1),
      },
      {
        label: 'Set the theme',
        code: (s) => `setProp(${s}, 'theme', 'high-contrast')`,
        run: (settings: Settings) =>
          setProp(settings, 'theme', 'high-contrast'),
      },
    ],
  },
  deleteProp: {
    name: 'deleteProp',
    summary: 'Returns the object without the given key.',
    source: 'settings',
    updatesSource: true,
    operations: [
      {
        label: 'Delete beta',
        code: (s) => `deleteProp(${s}, 'beta')`,
        run: (settings: Settings) => deleteProp(settings, 'beta'),
      },
    ],
  },
  toggle: {
    name: 'toggle',
    summary: 'Flips a boolean key of an object.',
    source: 'settings',
    updatesSource: true,
    operations: [
      {
        label: 'Toggle darkMode',
        code: (s) => `toggle(${s}, 'darkMode')`,
        run: (settings: Settings) => toggle(settings, 'darkMode'),
      },
    ],
  },
  slice: {
    name: 'slice',
    summary: 'Builds a new object with only the given keys.',
    source: 'settings',
    updatesSource: false,
    operations: [
      {
        label: 'Keep theme and fontSize',
        code: (s) => `slice(${s}, ['theme', 'fontSize'])`,
        run: (settings: Settings) => slice(settings, ['theme', 'fontSize']),
      },
      {
        label: 'Keep darkMode',
        code: (s) => `slice(${s}, 'darkMode')`,
        run: (settings: Settings) => slice(settings, 'darkMode'),
      },
    ],
  },
  dictionaryToArray: {
    name: 'dictionaryToArray',
    summary: 'Turns the values of a dictionary into an array.',
    source: 'usersById',
    updatesSource: false,
    operations: [
      {
        label: 'To an array',
        code: (s) => `dictionaryToArray(${s})`,
        run: (usersById: Record<number, User>) => dictionaryToArray(usersById),
      },
    ],
  },
};

const isHelperName = (name: string | null): name is HelperName =>
  !!name && name in HELPERS;

/**
 * One helper at work: its calls as buttons, the value before and the result
 * after, and proof that the source was not mutated.
 */
@Component({
  selector: 'rxa-transformation-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="actions">
      @for (operation of helper().operations; track operation.label) {
        <button
          class="btn btn-sm"
          [class.btn-primary]="$first"
          [class.btn-outline-primary]="!$first"
          (click)="apply(operation)"
        >
          {{ operation.label }}
        </button>
      }
      <button class="btn btn-sm btn-link" (click)="reset()">Reset</button>
    </div>

    <pre class="call"><code>{{ call() }}</code></pre>

    <div class="before-after">
      <figure>
        <figcaption>{{ sourceName() }}</figcaption>
        <pre>{{ json(before()) }}</pre>
      </figure>
      <span class="arrow" aria-hidden="true">→</span>
      <figure>
        <figcaption>
          result
          @if (result() !== undefined) {
            <span class="badge new">new reference</span>
            @if (untouched()) {
              <span class="badge kept">source untouched</span>
            }
          }
        </figcaption>
        <pre>{{
          result() === undefined ? 'Run a call above.' : json(result())
        }}</pre>
      </figure>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
      .call {
        margin: 0.75rem 0;
        padding: 0.5rem 0.75rem;
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-2);
        color: var(--rxa-text);
        font-family: var(--rxa-mono);
        font-size: 0.8rem;
        white-space: pre-wrap;
        min-height: 2.2rem;
      }
      .before-after {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
        align-items: start;
        gap: 0.75rem;
      }
      figure {
        margin: 0;
        min-width: 0;
      }
      figcaption {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.4rem;
        min-height: 1.5rem;
        margin-bottom: 0.25rem;
        font-family: var(--rxa-mono);
        font-size: 0.75rem;
        color: var(--rxa-text-muted);
      }
      figure pre {
        margin: 0;
        padding: 0.5rem 0.75rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface);
        color: var(--rxa-text);
        font-family: var(--rxa-mono);
        font-size: 0.75rem;
        /* one line per item; the box scrolls instead of breaking an item */
        white-space: pre;
        max-height: 15rem;
        overflow: auto;
      }
      .arrow {
        padding-top: 2.5rem;
        color: var(--rxa-text-muted);
        font-size: 1.25rem;
      }
      .badge {
        padding: 0.1rem 0.45rem;
        border-radius: var(--rxa-radius-pill);
        font-family: var(--rxa-font);
        font-size: 0.7rem;
        font-weight: 600;
      }
      .badge.new {
        background: var(--rxa-success-bg);
        color: var(--rxa-success);
      }
      .badge.kept {
        background: var(--rxa-info-bg);
        color: var(--rxa-info);
      }
      @media (max-width: 520px) {
        .before-after {
          grid-template-columns: minmax(0, 1fr);
        }
        .arrow {
          display: none;
        }
      }
    `,
  ],
})
export class TransformationPanelComponent implements OnInit {
  readonly helper = input.required<Helper>();

  protected readonly sourceName = computed(
    () => SOURCE_NAMES[this.helper().source],
  );
  /** The value the next call runs on. */
  protected readonly before = signal<unknown>(undefined);
  protected readonly result = signal<unknown>(undefined);
  protected readonly untouched = signal(true);
  protected readonly call = signal('');

  private readonly initial = computed(() => INITIAL[this.helper().source]);

  ngOnInit(): void {
    // Start with the first call run, so the reader sees a result right away.
    this.reset();
    this.apply(this.helper().operations[0]);
  }

  apply(operation: Operation): void {
    const helper = this.helper();
    // A result that becomes the next source shows the source it ran on.
    const source = helper.updatesSource
      ? (this.result() ?? this.before())
      : this.before();
    const snapshot = JSON.stringify(source);
    const result = operation.run(source as never);

    this.before.set(source);
    this.result.set(result);
    this.untouched.set(JSON.stringify(source) === snapshot);
    this.call.set(operation.code(this.sourceName()));
  }

  reset(): void {
    this.before.set(this.initial());
    this.result.set(undefined);
    this.untouched.set(true);
    this.call.set(`// ${this.helper().summary}`);
  }

  /**
   * The value as a JS literal, like the call above it: one line per array
   * item or object key, to scan at a glance.
   */
  protected json(value: unknown): string {
    if (Array.isArray(value)) {
      return value.length
        ? `[\n${value.map((item) => `  ${literal(item)}`).join(',\n')}\n]`
        : '[]';
    }
    if (value && typeof value === 'object') {
      const entries = Object.entries(value);
      return entries.length
        ? `{\n${entries.map(([key, item]) => `  ${key}: ${literal(item)}`).join(',\n')}\n}`
        : '{}';
    }
    return literal(value);
  }
}

/**
 * Demo for `@rx-angular/cdk/transformations`. Every helper returns a new
 * array or object instead of mutating its input. With `?helper=<name>` (as
 * on the docs page of one helper) it shows only that helper.
 */
@Component({
  selector: 'rxa-transformations-demo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RemountDirective, DocsLinkComponent, TransformationPanelComponent],
  template: `
    <rxa-docs-link
      docs="packages/cdk/reference/transformations"
      source="apps/demos/src/app/features/cdk/transformations"
    />

    @if (focus; as helper) {
      <h2>
        <code>{{ helper.name }}()</code>
      </h2>
      <p class="text-muted">
        {{ helper.summary }} Click a call to run it on
        <code>{{ sourceNames[helper.source] }}</code
        >: the result is a new
        {{ helper.source === 'users' ? 'array' : 'object' }}
        and the source is never mutated.
        @if (helper.updatesSource) {
          Each click runs on the previous result, as an update in state would.
        }
      </p>
      <div class="card p-3 mb-3">
        <rxa-transformation-panel [helper]="helper" />
      </div>
    } @else {
      <h2>Transformations: immutable array and object updates</h2>
      <p class="text-muted">
        <code>&#64;rx-angular/cdk/transformations</code> updates arrays and
        objects immutably: every helper returns a new reference and leaves its
        input as it was, which is what signals, <code>OnPush</code> and
        <code>rxState</code> rely on to see a change. Pick a helper and run it.
      </p>

      @for (group of groups; track group.title) {
        <section class="card p-3 mb-3">
          <h3 class="group-title">{{ group.title }}</h3>
          <div class="tabs" role="tablist">
            @for (name of group.helpers; track name) {
              <button
                role="tab"
                class="btn btn-sm"
                [class.btn-secondary]="group.selected() === name"
                [class.btn-outline-secondary]="group.selected() !== name"
                [attr.aria-selected]="group.selected() === name"
                (click)="group.selected.set(name)"
              >
                {{ name }}()
              </button>
            }
          </div>
          <ng-container *rxaRemount="group.selected(); let name">
            <p class="text-muted summary">{{ helpers[name].summary }}</p>
            <rxa-transformation-panel [helper]="helpers[name]" />
          </ng-container>
        </section>
      }
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .group-title {
        margin: 0 0 0.75rem;
        font-size: 1.05rem;
      }
      .tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
      }
      .tabs .btn {
        font-family: var(--rxa-mono);
      }
      .summary {
        margin: 0.75rem 0;
      }
    `,
  ],
})
export class TransformationsComponent {
  protected readonly helpers = HELPERS;
  protected readonly sourceNames = SOURCE_NAMES;

  private readonly helperParam =
    inject(ActivatedRoute).snapshot.queryParamMap.get('helper');
  protected readonly focus = isHelperName(this.helperParam)
    ? HELPERS[this.helperParam]
    : null;

  protected readonly groups = [
    {
      title: 'Arrays',
      helpers: ARRAY_HELPERS,
      selected: signal<HelperName>('insert'),
    },
    {
      title: 'Objects',
      helpers: OBJECT_HELPERS,
      selected: signal<HelperName>('patch'),
    },
  ];
}

/** One value as a short JS literal: `{ id: 1, name: 'Ada' }`. */
function literal(value: unknown): string {
  if (typeof value === 'string') return `'${value}'`;
  if (Array.isArray(value)) return `[${value.map(literal).join(', ')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value);
    return entries.length
      ? `{ ${entries.map(([key, item]) => `${key}: ${literal(item)}`).join(', ')} }`
      : '{}';
  }
  return String(value);
}
