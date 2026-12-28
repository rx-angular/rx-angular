/** One row of the demo list. Rows are immutable: a patch replaces the object. */
export interface Row {
  id: number;
  label: string;
  value: number;
  /** The change of the last patch, drives the up / down arrow. */
  delta: number;
  /** Every third row carries a note, which makes it taller. */
  note: string | null;
  /** True for the rows patched by the latest live update. */
  flash: boolean;
}

export const ROW_COUNT = 10_000;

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

const SHORT_NOTES = [
  'Restocked this morning.',
  'Price under review.',
  'Flagged by the nightly import.',
  'Back in the catalog.',
];

const LONG_NOTES = [
  'The supplier changed the pack size, so the unit price was recalculated from the new invoice and the old price was archived for the audit.',
  'Two warehouses report different stock levels for this item. The numbers are reconciled every night, until then the lower one is shown.',
  'Discontinued by the manufacturer. The remaining units are sold at the current price, a successor item is listed as soon as it arrives.',
];

export function makeRows(count: number): Row[] {
  return Array.from({ length: count }, (_, id) => ({
    id,
    label: `${ADJECTIVES[id % ADJECTIVES.length]} ${NOUNS[(id * 7) % NOUNS.length]}`,
    value: 20 + ((id * 37) % 1000) / 10,
    delta: 0,
    note:
      id % 3 !== 0
        ? null
        : id % 9 === 0
          ? LONG_NOTES[(id / 9) % LONG_NOTES.length]
          : SHORT_NOTES[(id / 3) % SHORT_NOTES.length],
    flash: false,
  }));
}

/**
 * Returns a copy of `rows` where the rows at `indexes` got a new value and the
 * rows patched last time (`previous`) lost their highlight.
 */
export function patchRows(
  rows: Row[],
  indexes: Iterable<number>,
  previous: Iterable<number>,
): Row[] {
  const next = rows.slice();
  for (const i of previous) {
    next[i] = { ...next[i], flash: false };
  }
  for (const i of indexes) {
    const row = next[i];
    const delta = Math.round((Math.random() * 4 - 2) * 100) / 100 || 0.01;
    next[i] = {
      ...row,
      value: Math.max(1, row.value + delta),
      delta,
      flash: true,
    };
  }
  return next;
}
