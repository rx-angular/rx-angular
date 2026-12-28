import type { Metafile } from 'esbuild';
import type { MergeStrategy } from '../../core';
import {
  hasTopLevelAwait,
  includeStaticImporters,
  isolateTopLevelAwaitChunks,
} from './top-level-await';

describe('hasTopLevelAwait', () => {
  it.each([
    ['an awaited expression', `const config = await import('./config.js');`],
    ['an await inside of a block', `if (a) { try { await a(); } catch {} }`],
    ['an await inside of a call', `console.log(await a);`],
    ['a for await loop', `for await (const item of items) { use(item); }`],
    ['an exported await', `export const value = await load();`],
  ])('finds %s', (_, code) => {
    expect(hasTopLevelAwait(code)).toBe(true);
  });

  it.each([
    ['code without await', `import { a } from './a.js'; a();`],
    ['an async function', `async function load() { await a(); } load();`],
    ['an async arrow function', `const load = async () => await a();`],
    [
      'an async method',
      `class A { async load() { for await (const b of c) {} } }`,
    ],
    ['an async callback', `items.map(async (item) => { await item; });`],
    ['the word in a string', `console.log('await the result');`],
  ])('ignores %s', (_, code) => {
    expect(hasTopLevelAwait(code)).toBe(false);
  });
});

describe('includeStaticImporters', () => {
  const output = (
    imports: Metafile['outputs'][string]['imports'],
  ): Metafile['outputs'][string] => ({
    bytes: 0,
    inputs: {},
    exports: [],
    imports,
  });
  // main -> feature -> setup (awaits), main -> shared, setup -> lazy (dynamic)
  const outputs: Metafile['outputs'] = {
    'main.js': output([
      { path: 'feature.js', kind: 'import-statement' },
      { path: 'shared.js', kind: 'import-statement' },
    ]),
    'feature.js': output([{ path: 'setup.js', kind: 'import-statement' }]),
    'setup.js': output([{ path: 'lazy.js', kind: 'dynamic-import' }]),
    'lazy.js': output([{ path: 'shared.js', kind: 'import-statement' }]),
    'shared.js': output([]),
  };

  it('adds the chunks that import an awaiting chunk statically', () => {
    expect([...includeStaticImporters(new Set(['setup.js']), outputs)]).toEqual(
      ['setup.js', 'feature.js', 'main.js'],
    );
  });

  it('does not follow dynamic imports', () => {
    expect([...includeStaticImporters(new Set(['lazy.js']), outputs)]).toEqual([
      'lazy.js',
    ]);
  });
});

describe('isolateTopLevelAwaitChunks', () => {
  const strategy: MergeStrategy = new Map([
    ['main.js', ['main.js', 'chunk-a.js', 'chunk-b.js']],
    ['lazy.js', ['lazy.js', 'chunk-c.js']],
    ['other.js', ['other.js']],
  ]);

  it('keeps the strategy if no chunk has top-level await', () => {
    expect(isolateTopLevelAwaitChunks(strategy, new Set())).toBe(strategy);
  });

  it('merges the rest of the group under a new owner', () => {
    expect([
      ...isolateTopLevelAwaitChunks(strategy, new Set(['main.js'])),
    ]).toEqual([
      ['main.js', ['main.js']],
      ['chunk-a.js', ['chunk-a.js', 'chunk-b.js']],
      ['lazy.js', ['lazy.js', 'chunk-c.js']],
      ['other.js', ['other.js']],
    ]);
  });

  it('takes a member out of its group', () => {
    expect([
      ...isolateTopLevelAwaitChunks(strategy, new Set(['chunk-c.js'])),
    ]).toEqual([
      ['main.js', ['main.js', 'chunk-a.js', 'chunk-b.js']],
      ['chunk-c.js', ['chunk-c.js']],
      ['lazy.js', ['lazy.js']],
      ['other.js', ['other.js']],
    ]);
  });
});
