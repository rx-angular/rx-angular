import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** How long one tile blocks the main thread while it is created. */
export const TILE_COST_MS = 4;

export interface Tile {
  id: number;
  /** Opacity of the tile's brand color, so the grid shows a pattern. */
  shade: number;
}

export function createTiles(count: number, run: number): Tile[] {
  return Array.from({ length: count }, (_, i) => ({
    id: run * count + i,
    shade: 0.35 + ((i * 7) % 13) / 20,
  }));
}

/** Blocks the main thread for `ms`, like an expensive component would. */
function burn(ms: number): void {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    // busy wait on purpose
  }
}

/**
 * A deliberately expensive component: creating one costs ~4 ms of main-thread
 * time, standing in for a heavy row, chart or card.
 */
@Component({
  selector: 'rxa-heavy-tile',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ``,
  host: {
    class: 'heavy-tile',
    '[style.opacity]': 'tile().shade',
  },
  styles: [
    `
      :host {
        display: block;
        aspect-ratio: 1;
        border-radius: 3px;
        background: var(--rxa-brand);
      }
    `,
  ],
})
export class HeavyTileComponent {
  readonly tile = input.required<Tile>();

  constructor() {
    burn(TILE_COST_MS);
  }
}
