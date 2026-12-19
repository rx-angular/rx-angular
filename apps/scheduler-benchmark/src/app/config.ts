/** The scheduling variants the benchmark compares, see README.md. */
export const VARIANTS = [
  // main: the work loop continues with MessageChannel messages
  'baseline',
  // PR #1672: one scheduler.postTask task per piece of render work
  'post-task-per-item',
  // this PR: provideRxRenderStrategies({ usePostTask: true })
  'use-post-task',
] as const;
export type Variant = (typeof VARIANTS)[number];

export type BaseStrategy = 'normal' | 'userBlocking' | 'low';

export interface BenchConfig {
  variant: Variant;
  /** The concurrent strategy the variant is based on. */
  base: BaseStrategy;
  /** Number of items RxFor renders. */
  items: number;
  /** Main-thread time each item costs when it is created, in ms. */
  cost: number;
  /**
   * Competing work: another script on the page that works in chunks of this
   * many ms and yields with `postMessage`, like an analytics or third-party
   * script. 0 turns it off.
   */
  competing: number;
}

export function readConfig(): BenchConfig {
  const params = new URLSearchParams(location.search);
  const variant = (params.get('variant') ?? 'baseline') as Variant;
  if (!VARIANTS.includes(variant)) {
    throw new Error(`Unknown variant ${variant}`);
  }
  return {
    variant,
    base: (params.get('base') ?? 'normal') as BaseStrategy,
    items: Number(params.get('items') ?? 300),
    cost: Number(params.get('cost') ?? 4),
    competing: Number(params.get('competing') ?? 0),
  };
}

/** The strategy name RxFor uses for a config. */
export function strategyName(config: BenchConfig): string {
  if (config.variant === 'post-task-per-item') {
    return {
      userBlocking: 'postTaskUserBlocking',
      normal: 'postTaskUserVisible',
      low: 'postTaskBackground',
    }[config.base];
  }
  return config.base;
}

/** Blocks the main thread for `ms`, like an expensive component. */
export function busy(ms: number): void {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    // burn time
  }
}
