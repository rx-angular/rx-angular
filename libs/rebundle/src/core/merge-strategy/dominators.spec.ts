import type { BundleGraph, BundleGraphImport } from './contracts';
import { createDominatorTree } from './dominators';

describe('createDominatorTree', () => {
  it('orders an output before the outputs it imports', () => {
    const graph = createGraph({
      main: ['a', 'b'],
      a: ['c'],
      b: ['c'],
      c: [],
    });

    expect(createDominatorTree(graph, 'main').order).toEqual([
      'main',
      'b',
      'a',
      'c',
    ]);
  });

  it('finds the outputs that are only reachable through another output', () => {
    // main → a → a1 → a2
    //      → b → b1
    //   a and b → shared
    const { dominates } = createDominatorTree(
      createGraph({
        main: ['a', 'b'],
        a: ['a1', 'shared'],
        a1: ['a2'],
        a2: [],
        b: ['b1', 'shared'],
        b1: [],
        shared: [],
      }),
      'main',
    );

    expect(dominates('a', 'a1')).toBe(true);
    expect(dominates('a', 'a2')).toBe(true);
    expect(dominates('a1', 'a2')).toBe(true);
    expect(dominates('b', 'b1')).toBe(true);
    expect(dominates('main', 'shared')).toBe(true);

    expect(dominates('a', 'shared')).toBe(false);
    expect(dominates('b', 'shared')).toBe(false);
    expect(dominates('a', 'b1')).toBe(false);
    expect(dominates('a2', 'a')).toBe(false);
  });

  it('lets an output dominate itself', () => {
    const { dominates } = createDominatorTree(
      createGraph({ main: ['a'], a: [] }),
      'main',
    );

    expect(dominates('a', 'a')).toBe(true);
  });

  it('handles cycles', () => {
    const { dominates } = createDominatorTree(
      createGraph({
        main: ['a'],
        a: ['b'],
        b: ['a', 'c'],
        c: [],
      }),
      'main',
    );

    expect(dominates('a', 'b')).toBe(true);
    expect(dominates('b', 'c')).toBe(true);
    expect(dominates('b', 'a')).toBe(false);
  });

  it('handles an output with a second way in that is found later', () => {
    // `b` looks dominated by `a` until the edge from `e` is taken into
    // account, which needs a second pass over the graph.
    const { dominates } = createDominatorTree(
      createGraph({
        main: ['a', 'd'],
        a: ['b'],
        b: ['c'],
        c: ['e'],
        d: ['e', 'c'],
        e: ['b'],
      }),
      'main',
    );

    expect(dominates('b', 'c')).toBe(false);
    expect(dominates('a', 'b')).toBe(false);
    expect(dominates('main', 'c')).toBe(true);
  });

  it('does not exceed the call stack on a deep import chain', () => {
    const depth = 50_000;
    const imports: Record<string, string[]> = { main: ['chunk-0'] };

    for (let i = 0; i < depth; i++) {
      imports[`chunk-${i}`] = i + 1 < depth ? [`chunk-${i + 1}`] : [];
    }

    const { dominates } = createDominatorTree(createGraph(imports), 'main');

    expect(dominates('chunk-0', `chunk-${depth - 1}`)).toBe(true);
  });
});

function createGraph(imports: Record<string, string[]>): BundleGraph {
  return new Map(
    Object.entries(imports).map(([path, imported]) => [
      path,
      {
        path,
        imports: imported.map(
          (importedPath): BundleGraphImport => ({
            path: importedPath,
            kind: 'import-statement',
          }),
        ),
        isEntryPoint: false,
        bytes: 0,
      },
    ]),
  );
}
