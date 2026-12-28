import type { Metafile } from 'esbuild';
import type { BundleGraph, MergeStrategy } from './contracts';
import { createBundleGraph, getReachableGraphOutputPaths } from './graph';
import { getStaticClosure } from './graph-queries';
import { createReachabilityMergeGroups } from './reachability-strategy';

describe('createReachabilityMergeGroups', () => {
  it('groups each entry point with dependencies only reachable through it', () => {
    const metafile = createMetafile();
    const graph = createBundleGraph('dist/main.js', metafile);

    expect(
      toEntries(createReachabilityMergeGroups('dist/main.js', graph)),
    ).toEqual([
      ['dist/main.js', ['dist/main.js', 'dist/root-shared.js']],
      ['dist/settings.js', ['dist/settings.js']],
      ['dist/admin.js', ['dist/admin.js', 'dist/admin-only.js']],
    ]);
  });

  it('keeps shared dependencies out of lazy entry point groups', () => {
    const metafile = createMetafile();
    const graph = createBundleGraph('dist/main.js', metafile);

    expect(
      toEntries(createReachabilityMergeGroups('dist/main.js', graph)).some(
        ([owner, chunks]) =>
          owner !== 'dist/main.js' && chunks.includes('dist/shared-feature.js'),
      ),
    ).toBe(false);
  });
});

describe('createReachabilityMergeGroups on generated graphs', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])(
    'creates the groups of the reference implementation (seed %i)',
    (seed) => {
      const metafile = createRandomMetafile(seed, 120);
      const graph = createBundleGraph('main.js', metafile);

      expect(
        toEntries(createReachabilityMergeGroups('main.js', graph)),
      ).toEqual(toEntries(referenceMergeGroups('main.js', graph)));
    },
  );

  it('merges dependencies of a lazy entry point into it', () => {
    // Guards the generated graphs against being trivial.
    const graph = createBundleGraph('main.js', createRandomMetafile(1, 120));
    const groups = toEntries(createReachabilityMergeGroups('main.js', graph));

    expect(
      groups.filter(
        ([owner, chunks]) => owner !== 'main.js' && chunks.length > 1,
      ).length,
    ).toBeGreaterThan(3);
  });
});

/**
 * The definition the strategy implements, in its most direct form: a
 * dependency belongs to a lazy entry point if it cannot be reached from the
 * application entry anymore once the imports of that entry point are removed.
 * One graph traversal per entry point, too slow for large applications.
 */
function referenceMergeGroups(root: string, graph: BundleGraph): MergeStrategy {
  const groups: MergeStrategy = new Map();
  const assigned = new Set<string>([root]);
  const rootStaticClosure = getStaticClosure({ graph }, root);
  const postOrder: string[] = [];
  const visited = new Set<string>();
  const visit = (outputPath: string): void => {
    if (visited.has(outputPath)) {
      return;
    }

    visited.add(outputPath);
    graph.get(outputPath)?.imports.forEach(({ path }) => visit(path));
    postOrder.push(outputPath);
  };

  groups.set(root, [root, ...rootStaticClosure]);
  rootStaticClosure.forEach((outputPath) => assigned.add(outputPath));
  visit(root);

  for (const entryPoint of postOrder.reverse()) {
    if (entryPoint === root || !graph.get(entryPoint)?.isEntryPoint) {
      continue;
    }

    const reachableWithoutEntryPoint = new Set(
      getReachableGraphOutputPaths(
        graph,
        root,
        (imported) => imported.path === entryPoint,
      ),
    );
    const chunks = [entryPoint];

    assigned.add(entryPoint);

    for (const outputPath of getStaticClosure({ graph }, entryPoint)) {
      if (
        !assigned.has(outputPath) &&
        !reachableWithoutEntryPoint.has(outputPath)
      ) {
        chunks.push(outputPath);
        assigned.add(outputPath);
      }
    }

    groups.set(entryPoint, chunks);
  }

  return groups;
}

/**
 * A graph in the shape esbuild produces: lazy entry points, loaded with
 * dynamic imports, and shared chunks that are imported statically.
 */
function createRandomMetafile(seed: number, size: number): Metafile {
  const random = createRandom(seed);
  const pick = (max: number) => Math.floor(random() * max);
  const names = Array.from({ length: size }, (_, i) =>
    i === 0 ? 'main.js' : `chunk-${i}.js`,
  );
  const isEntryPoint = names.map((_, i) => i === 0 || random() < 0.2);
  const sharedChunks = names.filter((_, i) => !isEntryPoint[i]);
  const lazyEntryPoints = names.filter((_, i) => i > 0 && isEntryPoint[i]);
  const outputs: Metafile['outputs'] = {};

  names.forEach((name, i) => {
    const imports = new Map<string, ReturnType<typeof importStatement>>();

    for (let n = pick(4); n > 0; n--) {
      const imported = sharedChunks[pick(sharedChunks.length)];

      if (imported !== name) {
        imports.set(imported, importStatement(imported));
      }
    }

    for (let n = pick(isEntryPoint[i] ? 3 : 2); n > 0; n--) {
      const imported = lazyEntryPoints[pick(lazyEntryPoints.length)];

      if (imported !== name) {
        imports.set(imported, dynamicImport(imported));
      }
    }

    outputs[name] = output({
      imports: [...imports.values()],
      entryPoint: isEntryPoint[i] ? `src/${name}` : undefined,
    });
  });

  return { inputs: {}, outputs };
}

/** Mulberry32, a small seeded random number generator. */
function createRandom(seed: number): () => number {
  let state = seed;

  return () => {
    state = (state + 0x6d2b79f5) | 0;

    let t = Math.imul(state ^ (state >>> 15), 1 | state);

    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createMetafile(): Metafile {
  return {
    inputs: {},
    outputs: {
      'dist/main.js': output({
        entryPoint: 'src/main.ts',
        imports: [
          importStatement('dist/root-shared.js'),
          dynamicImport('dist/admin.js'),
          dynamicImport('dist/settings.js'),
        ],
      }),
      'dist/root-shared.js': output(),
      'dist/admin.js': output({
        entryPoint: 'src/admin.ts',
        imports: [
          importStatement('dist/admin-only.js'),
          importStatement('dist/shared-feature.js'),
        ],
      }),
      'dist/settings.js': output({
        entryPoint: 'src/settings.ts',
        imports: [importStatement('dist/shared-feature.js')],
      }),
      'dist/admin-only.js': output(),
      'dist/shared-feature.js': output(),
    },
  };
}

function output(options: Partial<Metafile['outputs'][string]> = {}) {
  if (options.entryPoint === undefined) {
    delete options.entryPoint;
  }

  return {
    imports: [],
    exports: [],
    inputs: {},
    bytes: 1,
    ...options,
  } satisfies Metafile['outputs'][string];
}

function importStatement(path: string) {
  return {
    path,
    kind: 'import-statement',
  } satisfies Metafile['outputs'][string]['imports'][number];
}

function dynamicImport(path: string) {
  return {
    path,
    kind: 'dynamic-import',
  } satisfies Metafile['outputs'][string]['imports'][number];
}

function toEntries(strategy: Map<string, string[]>): [string, string[]][] {
  return [...strategy.entries()];
}
