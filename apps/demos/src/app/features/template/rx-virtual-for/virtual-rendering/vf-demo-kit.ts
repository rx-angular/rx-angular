import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  model,
} from '@angular/core';
import { RxStrategyProvider } from '@rx-angular/cdk/render-strategies';
import { ListRange } from '@rx-angular/template/virtual-scrolling';

/**
 * Shared pieces of the rxVirtualFor demos in this folder: the demo data, the
 * scroll strategy switch, the settings panel and the common styles.
 */

export type ScrollStrategyName = 'fixed' | 'dynamic' | 'autosize';

export interface Option<T> {
  id: T;
  label: string;
}

export const SCROLL_STRATEGIES: Option<ScrollStrategyName>[] = [
  { id: 'fixed', label: 'Fixed size' },
  { id: 'dynamic', label: 'Dynamic size' },
  { id: 'autosize', label: 'Autosize' },
];

/** What each scroll strategy does with the demo rows, shown under the switch. */
export const STRATEGY_HINTS: Record<
  ScrollStrategyName,
  { code: string; text: string }
> = {
  fixed: {
    code: '[itemSize]="40"',
    text: 'every row is 40px tall, so the notes are hidden.',
  },
  dynamic: {
    code: '[dynamic]="rowSize"',
    text: 'rowSize(item) returns 64px for rows with a note, 40px for the others.',
  },
  autosize: {
    code: 'autosize',
    text: 'rows are measured as they render, so long text wraps freely.',
  },
};

/** One row of the demo lists. */
export interface DemoItem {
  id: number;
  title: string;
  /** A short note on every third row, it makes the row taller. */
  note: string | null;
  /** Free text of one to three sentences, shown by the autosize lists. */
  body: string;
}

const ADJECTIVES = [
  'Amber',
  'Brisk',
  'Cobalt',
  'Dusty',
  'Early',
  'Frosty',
  'Golden',
  'Hollow',
  'Ivory',
  'Jade',
  'Lunar',
  'Misty',
];

const NOUNS = [
  'valve',
  'sensor',
  'relay',
  'beacon',
  'socket',
  'gauge',
  'turbine',
  'lantern',
  'switch',
  'filter',
  'pump',
];

const NOTES = [
  'Restocked this morning.',
  'Price under review.',
  'Flagged by the nightly import.',
  'Back in the catalog.',
];

const SENTENCES = [
  'Checked by the night shift.',
  'The supplier changed the pack size, so the unit price was recalculated from the new invoice.',
  'Two warehouses report different stock levels, the lower one is shown until the nightly sync.',
  'Ships in two days.',
  'Discontinued by the manufacturer, the remaining units are sold at the current price.',
  'Popular this week.',
  'A successor item is listed as soon as it arrives.',
];

/** Deterministic rows, so a reload shows the same list. */
export function makeItems(count: number): DemoItem[] {
  return Array.from({ length: count }, (_, id) => ({
    id,
    title: `${ADJECTIVES[id % ADJECTIVES.length]} ${NOUNS[(id * 7) % NOUNS.length]}`,
    note: id % 3 === 0 ? NOTES[(id / 3) % NOTES.length] : null,
    body: Array.from(
      { length: 1 + (id % 3) },
      (_, i) => SENTENCES[(id * 5 + i * 3) % SENTENCES.length],
    ).join(' '),
  }));
}

/** The height of a row for the dynamic size strategy. */
export const rowSize = (item: DemoItem): number => (item.note ? 64 : 40);

export function formatRange({ start, end }: ListRange): string {
  return end > start ? `${start}–${end - 1}` : '–';
}

/** Clamps a typed row index to the list, `null` for an empty field. */
export function clampIndex(value: number, count: number): number | null {
  if (Number.isNaN(value) || count === 0) {
    return null;
  }
  return Math.min(Math.max(Math.round(value), 0), count - 1);
}

/** A labelled segmented control: one pressed button out of a few. */
@Component({
  selector: 'rxa-vf-segmented',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="vf-caption" aria-hidden="true">
      @if (code()) {
        <code>{{ label() }}</code>
      } @else {
        {{ label() }}
      }
    </span>
    <div class="vf-segmented" role="group" [attr.aria-label]="label()">
      @for (option of options(); track option.id) {
        <button
          type="button"
          [attr.aria-pressed]="value() === option.id"
          (click)="value.set(option.id)"
        >
          {{ option.label }}
        </button>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        flex-direction: column;
        gap: 0.3rem;
        min-width: 0;
      }
      .vf-caption {
        font-size: 0.8125rem;
        font-weight: 600;
        color: var(--rxa-text-muted);
      }
      .vf-segmented {
        display: inline-flex;
        flex-wrap: wrap;
        padding: 3px;
        gap: 2px;
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-3);
        border: 1px solid var(--rxa-border);
      }
      button {
        font: inherit;
        font-size: 0.8rem;
        font-weight: 600;
        min-height: 26px;
        padding: 0.3rem 0.7rem;
        border: 0;
        border-radius: calc(var(--rxa-radius-sm) - 2px);
        background: transparent;
        color: var(--rxa-text-muted);
        cursor: pointer;
      }
      button:hover {
        color: var(--rxa-text);
      }
      button[aria-pressed='true'] {
        background: var(--rxa-surface);
        color: var(--rxa-brand-text);
        box-shadow: var(--rxa-shadow-sm);
      }
      button:focus-visible {
        outline: 2px solid var(--rxa-brand-text);
        outline-offset: 1px;
      }
      @media (pointer: coarse) {
        button {
          min-height: 40px;
        }
      }
    `,
  ],
})
export class VfSegmentedComponent<T> {
  readonly label = input.required<string>();
  /** Shows the label as code, for an input name. */
  readonly code = input(false);
  readonly options = input.required<Option<T>[]>();
  readonly value = model.required<T>();
}

/**
 * The rarely changed inputs of a list behind a "Settings" disclosure:
 * `runwayItems`, `runwayItemsOpposite` and the render `strategy`.
 */
@Component({
  selector: 'rxa-vf-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details class="vf-settings">
      <summary>Settings</summary>
      <div class="vf-settings__body">
        <label class="vf-field">
          <code>runwayItems</code>
          <input
            class="rxa-demo-input"
            type="number"
            min="0"
            max="100"
            [value]="runwayItems()"
            (change)="runwayItems.set(toCount($any($event.target).value))"
          />
        </label>
        <label class="vf-field">
          <code>runwayItemsOpposite</code>
          <input
            class="rxa-demo-input"
            type="number"
            min="0"
            max="100"
            [value]="runwayItemsOpposite()"
            (change)="
              runwayItemsOpposite.set(toCount($any($event.target).value))
            "
          />
        </label>
        <label class="vf-field">
          Render <code>strategy</code>
          <select
            class="rxa-demo-input"
            (change)="strategy.set($any($event.target).value)"
          >
            @for (name of strategyNames; track name) {
              <option [value]="name" [selected]="name === strategy()">
                {{ name }}
              </option>
            }
          </select>
        </label>
      </div>
      <p class="vf-settings__hint">
        The runway is how many rows are rendered ahead of the scroll direction
        and behind it. The render strategy schedules the change detection of the
        rows.
      </p>
    </details>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .vf-settings {
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-2);
      }
      summary {
        display: flex;
        align-items: center;
        min-height: 32px;
        padding: 0.25rem 0.75rem;
        font-size: 0.85rem;
        font-weight: 600;
        cursor: pointer;
        border-radius: var(--rxa-radius-sm);
      }
      summary:focus-visible {
        outline: 2px solid var(--rxa-brand-text);
        outline-offset: 1px;
      }
      .vf-settings__body {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem 1rem;
        padding: 0.25rem 0.75rem 0.5rem;
      }
      .vf-field {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        font-size: 0.8125rem;
        font-weight: 600;
        color: var(--rxa-text-muted);
      }
      .vf-field input {
        width: 7rem;
      }
      .vf-field select {
        min-width: 9rem;
      }
      .vf-field .rxa-demo-input {
        min-height: 32px;
        padding: 0.3rem 0.5rem;
        font-size: 0.85rem;
      }
      .vf-settings__hint {
        margin: 0;
        padding: 0 0.75rem 0.75rem;
        font-size: 0.8125rem;
        color: var(--rxa-text-muted);
      }
    `,
  ],
})
export class VfSettingsComponent {
  readonly runwayItems = model(10);
  readonly runwayItemsOpposite = model(2);
  readonly strategy = model('normal');

  protected readonly strategyNames = inject(RxStrategyProvider).strategyNames;

  protected toCount(value: string): number {
    const count = Math.round(Number(value));
    return Number.isFinite(count) ? Math.min(Math.max(count, 0), 100) : 0;
  }
}

/**
 * Styles every demo of the folder shares: the toolbar, the scroll-to form,
 * the stats and the rows. Added to each component's `styles`.
 */
export const VF_DEMO_STYLES = `
  :host {
    display: block;
  }
  .vf-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 0.75rem 1rem;
    margin-bottom: 0.75rem;
  }
  .vf-scroll-to {
    display: inline-flex;
    flex-direction: column;
    gap: 0.3rem;
    margin: 0;
  }
  .vf-scroll-to label {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--rxa-text-muted);
  }
  .vf-scroll-to__row {
    display: flex;
    gap: 0.4rem;
  }
  .vf-scroll-to input {
    width: 6rem;
    padding: 0.3rem 0.5rem;
    font-size: 0.85rem;
  }
  .vf-hint {
    margin: 0 0 0.75rem;
    font-size: 0.85rem;
    color: var(--rxa-text-muted);
  }
  /* Flex, not grid: a tile left alone on the last row takes the full width
     instead of leaving a gap next to it. */
  .vf-stats {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin: 0.75rem 0;
  }
  .vf-stats .rxa-stat {
    flex: 1 1 130px;
    min-width: 0;
  }
  .vf-stats dt {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--rxa-text-muted);
    overflow-wrap: break-word;
  }
  .vf-stats dt code {
    font-size: inherit;
  }
  .vf-stats dd {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .vf-stats dd small {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--rxa-text-muted);
  }
  .vf-stat--accent {
    border-color: var(--rxa-brand);
  }
  .vf-stat--accent dd {
    color: var(--rxa-brand-text);
  }
  rx-virtual-scroll-viewport {
    height: 100%;
  }
  .vrow {
    left: 0;
    width: 100%;
    box-sizing: border-box;
    display: grid;
    grid-template-columns: 3.25rem minmax(0, 1fr);
    align-content: center;
    column-gap: 0.75rem;
    padding: 0 0.85rem;
    border-bottom: 1px solid var(--rxa-border);
    background: var(--rxa-surface);
    color: var(--rxa-text);
    font-size: 0.875rem;
  }
  .vrow--fixed {
    height: 40px;
    overflow: hidden;
  }
  .vrow--dynamic {
    height: 40px;
    overflow: hidden;
  }
  .vrow--dynamic.vrow--tall {
    height: 64px;
  }
  .vrow--auto {
    min-height: 40px;
    padding-block: 0.55rem;
  }
  .vrow__id {
    grid-row: span 2;
    align-self: start;
    line-height: 1.5rem;
    font-family: var(--rxa-mono);
    font-size: 0.78rem;
    color: var(--rxa-text-muted);
    font-variant-numeric: tabular-nums;
  }
  .vrow__title {
    line-height: 1.5rem;
    font-weight: 600;
  }
  .vrow__note,
  .vrow__body {
    font-size: 0.8rem;
    line-height: 1.25rem;
    color: var(--rxa-text-muted);
  }
`;
