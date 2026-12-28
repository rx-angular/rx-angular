import {
  build,
  type BuildFailure,
  type BuildOptions,
  type BuildResult,
  type Plugin,
} from 'esbuild';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join } from 'node:path';
import { promisify } from 'node:util';
import rebundlePlugin, { type RebundlePluginOptions } from './index';

type FixtureResult = BuildResult<{ write: false; metafile: true }>;

interface FixtureOptions {
  esbuild?: BuildOptions;
  pluginOptions?: RebundlePluginOptions;
  pluginsBeforeRebundle?: Plugin[];
}

describe('rebundlePlugin', () => {
  const workspaces: string[] = [];

  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await Promise.all(
      workspaces.map((workspace) =>
        rm(workspace, { recursive: true, force: true }),
      ),
    );
  });

  async function writeFixture(files: Record<string, string>): Promise<string> {
    // The temporary directory can be a symlink (macOS). esbuild resolves it
    // for the paths in the metafile, but not for the paths of the output
    // files, so the fixture uses the real path for both to match.
    const workspace = await realpath(
      await mkdtemp(join(tmpdir(), 'rebundle-')),
    );
    workspaces.push(workspace);

    for (const [file, content] of Object.entries(files)) {
      await mkdir(dirname(join(workspace, file)), { recursive: true });
      await writeFile(join(workspace, file), content);
    }

    return workspace;
  }

  /**
   * The options the Angular application builder uses for the browser bundle,
   * as far as they matter for the plugin.
   */
  function esbuildOptions(workspace: string) {
    return {
      absWorkingDir: workspace,
      entryPoints: { main: 'src/main.ts' },
      outdir: workspace,
      bundle: true,
      splitting: true,
      format: 'esm',
      write: false,
      metafile: true,
      minify: true,
      entryNames: '[name]-[hash]',
      chunkNames: '[name]-[hash]',
      define: { ngDevMode: 'false', ngServerMode: 'false' },
      logLevel: 'silent',
    } satisfies BuildOptions;
  }

  /** Runs a real esbuild build with the rebundle plugin attached. */
  async function buildFixture(
    files: Record<string, string>,
    options: FixtureOptions = {},
  ): Promise<FixtureResult> {
    return build({
      ...esbuildOptions(await writeFixture(files)),
      ...options.esbuild,
      plugins: [
        ...(options.pluginsBeforeRebundle ?? []),
        rebundlePlugin(options.pluginOptions),
      ],
    });
  }

  function fileNames(result: FixtureResult): string[] {
    return result.outputFiles.map((file) => basename(file.path));
  }

  function findFile(result: FixtureResult, pattern: RegExp) {
    const file = result.outputFiles.find((candidate) =>
      pattern.test(basename(candidate.path)),
    );

    if (!file) {
      throw new Error(`No output file matches ${pattern}.`);
    }

    return file;
  }

  const lazyRouteApp = {
    'src/main.ts': `
      import { shared } from './shared';
      console.log(shared);
      import('./lazy').then((m) => m.run());
    `,
    'src/shared.ts': `export const shared = 'shared' + Math.random();`,
    'src/lazy.ts': `
      import { shared } from './shared';
      export function run() { console.log('lazy', shared); }
    `,
  };

  // `feature-dep` is only used by the feature, so it is merged into the chunk
  // of `feature.routes`, which `feature-child` then imports from.
  const featureApp = {
    'src/main.ts': `import('./feature.routes').then((m) => m.routes());`,
    'src/feature.routes.ts': `
      import { dep } from './feature-dep';
      export function routes() {
        console.log('routes', dep);
        return import('./feature-child').then((m) => m.child());
      }
    `,
    'src/feature-child.ts': `
      import { dep } from './feature-dep';
      export function child() { console.log('child', dep); }
    `,
    'src/feature-dep.ts': `export const dep = 'dep' + Math.random();`,
  };

  it('merges the static closure of the entry into the entry chunk', async () => {
    const result = await buildFixture(lazyRouteApp);

    expect(fileNames(result).filter((name) => name.endsWith('.js'))).toEqual([
      expect.stringMatching(/^main-/),
      expect.stringMatching(/^lazy-/),
    ]);
  });

  it('merges chunks that esbuild references through the public path', async () => {
    const result = await buildFixture(lazyRouteApp, {
      esbuild: { publicPath: 'https://cdn.example.com/app/' },
    });

    expect(fileNames(result).filter((name) => name.endsWith('.js'))).toEqual([
      expect.stringMatching(/^main-/),
      expect.stringMatching(/^lazy-/),
    ]);
    expect(findFile(result, /^main-/).text).not.toContain('cdn.example.com');
  });

  it('keeps JavaScript outputs that are not imported from the entry', async () => {
    // Angular's compiler plugin adds web worker bundles like this in its own
    // `onEnd`, which runs before the `onEnd` of user plugins.
    const addWorkerOutput: Plugin = {
      name: 'add-worker-output',
      setup({ onEnd, initialOptions }) {
        onEnd((result) => {
          const contents = new TextEncoder().encode('postMessage(1);');

          result.outputFiles?.push({
            path: join(
              initialOptions.absWorkingDir ?? '',
              'worker-ABCDEFGH.js',
            ),
            contents,
            hash: 'worker-hash',
            text: 'postMessage(1);',
          });

          if (result.metafile) {
            result.metafile.outputs['worker-ABCDEFGH.js'] = {
              imports: [],
              exports: [],
              inputs: {},
              bytes: contents.length,
              entryPoint: 'src/app.worker.ts',
            };
          }
        });
      },
    };

    const result = await buildFixture(
      {
        ...lazyRouteApp,
        'src/main.ts': `
          new Worker(new URL('worker-ABCDEFGH.js', import.meta.url));
          ${lazyRouteApp['src/main.ts']}
        `,
      },
      { pluginsBeforeRebundle: [addWorkerOutput] },
    );

    expect(findFile(result, /^main-/).text).toContain('worker-ABCDEFGH.js');
    expect(findFile(result, /^worker-ABCDEFGH\.js$/).text).toBe(
      'postMessage(1);',
    );
    expect(result.metafile.outputs['worker-ABCDEFGH.js']).toEqual(
      expect.objectContaining({ entryPoint: 'src/app.worker.ts' }),
    );
  });

  it('keeps imports external that esbuild left external', async () => {
    const result = await buildFixture(
      {
        ...lazyRouteApp,
        'src/main.ts': `
          import { map } from 'ext-lib/operators';
          console.log(map);
          ${lazyRouteApp['src/main.ts']}
        `,
      },
      { esbuild: { external: ['ext-lib'] } },
    );
    const main = findFile(result, /^main-/);

    expect(main.text).toContain('"ext-lib/operators"');
    expect(result.metafile.outputs[basename(main.path)].imports).toContainEqual(
      { path: 'ext-lib/operators', kind: 'import-statement', external: true },
    );
  });

  describe('source maps', () => {
    it('links source maps if esbuild links them', async () => {
      const result = await buildFixture(lazyRouteApp, {
        esbuild: { sourcemap: true },
      });
      const main = findFile(result, /^main-.*\.js$/);

      expect(main.text).toContain(
        `//# sourceMappingURL=${basename(main.path)}.map`,
      );
    });

    it('keeps hidden source maps hidden', async () => {
      const result = await buildFixture(lazyRouteApp, {
        esbuild: { sourcemap: 'external' },
      });
      const scripts = result.outputFiles.filter((file) =>
        file.path.endsWith('.js'),
      );

      expect(scripts.map((file) => `${basename(file.path)}.map`)).toEqual(
        fileNames(result).filter((name) => name.endsWith('.map')),
      );
      expect(
        scripts.filter((file) => file.text.includes('sourceMappingURL')),
      ).toEqual([]);
    });

    it('keeps the source paths relative to the output directory', async () => {
      const result = await buildFixture(lazyRouteApp, {
        esbuild: { sourcemap: true },
      });
      const sources = (pattern: RegExp): string[] =>
        JSON.parse(findFile(result, pattern).text).sources;

      expect(sources(/^main-.*\.js\.map$/)).toEqual([
        'src/shared.ts',
        'src/main.ts',
      ]);
      expect(sources(/^lazy-.*\.js\.map$/)).toEqual(['src/lazy.ts']);
    });
  });

  describe('license comments', () => {
    const licensedApp = {
      ...lazyRouteApp,
      'src/shared.ts': `
        /*! shared-lib v1.0.0 | MIT License */
        ${lazyRouteApp['src/shared.ts']}
      `,
    };

    it('keeps license comments if esbuild keeps them', async () => {
      const result = await buildFixture(licensedApp, {
        esbuild: { legalComments: 'eof' },
      });

      expect(findFile(result, /^main-/).text).toContain(
        'shared-lib v1.0.0 | MIT License',
      );
    });

    it('removes license comments if esbuild removes them', async () => {
      const result = await buildFixture(licensedApp, {
        esbuild: { legalComments: 'none' },
      });

      expect(findFile(result, /^main-/).text).not.toContain('MIT License');
    });
  });

  it('keeps the name and entry point of a lazy chunk that others import from', async () => {
    const result = await buildFixture(featureApp);
    const scripts = fileNames(result).filter((name) => name.endsWith('.js'));
    const routesFileName = scripts.find((name) =>
      name.startsWith('feature.routes-'),
    );

    expect(scripts.sort()).toEqual([
      expect.stringMatching(/^feature-child-/),
      expect.stringMatching(/^feature\.routes-/),
      expect.stringMatching(/^main-/),
    ]);
    expect(result.metafile.outputs[routesFileName ?? '']).toEqual(
      expect.objectContaining({ entryPoint: 'src/feature.routes.ts' }),
    );
  });

  describe('output files', () => {
    it('reports absolute paths like esbuild does', async () => {
      const result = await buildFixture(lazyRouteApp, {
        esbuild: { sourcemap: true },
      });

      expect(
        result.outputFiles.filter((file) => !isAbsolute(file.path)),
      ).toEqual([]);
      expect(Object.keys(result.metafile.outputs).sort()).toEqual(
        fileNames(result).sort(),
      );
    });

    it('names a hashed entry after its rebundled content', async () => {
      const withoutPlugin = await build(
        esbuildOptions(await writeFixture(featureApp)),
      );
      const defaultResult = await buildFixture(featureApp);
      // Without the reachability strategy `feature-dep` stays a chunk of its
      // own. The sources are the same, but the entry references another file.
      const customResult = await buildFixture(featureApp, {
        pluginOptions: {
          mergeStrategy: {
            name: 'custom',
            strategies: [
              {
                label: 'main',
                type: 'static-closure',
                entryPoint: 'src/main.ts',
              },
            ],
          },
        },
      });
      const esbuildName = fileNames(withoutPlugin).find((name) =>
        name.startsWith('main-'),
      );
      const defaultMain = findFile(defaultResult, /^main-/);
      const customMain = findFile(customResult, /^main-/);

      // The Angular builder only recognizes this form as the `main` entry.
      expect(basename(defaultMain.path)).toMatch(/^main-[0-9A-Z]{8}\.js$/);
      expect(basename(defaultMain.path)).not.toBe(esbuildName);
      expect(customMain.text).not.toBe(defaultMain.text);
      expect(basename(customMain.path)).not.toBe(basename(defaultMain.path));
    });

    it('updates the references to a renamed entry', async () => {
      const result = await buildFixture(lazyRouteApp, {
        esbuild: { sourcemap: true },
      });
      const main = findFile(result, /^main-.*\.js$/);
      const mainName = basename(main.path);
      const lazy = findFile(result, /^lazy-.*\.js$/);

      // The lazy chunk imports `shared`, which is part of the entry now.
      expect(lazy.text).toContain(`"./${mainName}"`);
      expect(result.metafile.outputs[basename(lazy.path)].imports).toEqual([
        { path: mainName, kind: 'import-statement' },
      ]);
      expect(main.text).toContain(`//# sourceMappingURL=${mainName}.map`);
      expect(JSON.parse(findFile(result, /^main-.*\.map$/).text).file).toBe(
        mainName,
      );
      expect(result.metafile.outputs[mainName].entryPoint).toBe('src/main.ts');
    });

    it('keeps the name of an entry without a hash', async () => {
      const result = await buildFixture(lazyRouteApp, {
        esbuild: { entryNames: '[name]' },
      });

      expect(fileNames(result)).toContain('main.js');
    });

    it('hashes the contents of the files', async () => {
      const first = await buildFixture(lazyRouteApp, {
        esbuild: { entryNames: '[name]' },
      });
      const second = await buildFixture(
        {
          ...lazyRouteApp,
          'src/shared.ts': `export const shared = 'changed' + Math.random();`,
        },
        { esbuild: { entryNames: '[name]' } },
      );
      const unchanged = await buildFixture(lazyRouteApp, {
        esbuild: { entryNames: '[name]' },
      });
      const mainHash = (result: FixtureResult) =>
        findFile(result, /^main\.js$/).hash;

      expect(mainHash(second)).not.toBe(mainHash(first));
      expect(mainHash(unchanged)).toBe(mainHash(first));
    });

    it('lists the chunks of the renamed entry in main-chunks.json', async () => {
      const result = await buildFixture(lazyRouteApp);

      expect(findFile(result, /^main-chunks\.json$/).text).toBe('[]');
      expect(result.metafile.outputs['main-chunks.json']).toBeDefined();
    });
  });

  describe('top-level await', () => {
    /** Writes the build to disk and runs its entry with Node.js. */
    async function run(result: FixtureResult): Promise<string[]> {
      const outDir = await mkdtemp(join(tmpdir(), 'rebundle-run-'));
      workspaces.push(outDir);

      await writeFile(join(outDir, 'package.json'), '{ "type": "module" }');

      for (const file of result.outputFiles) {
        await writeFile(join(outDir, basename(file.path)), file.contents);
      }

      // An unsettled top-level await ends the process with exit code 13.
      const { stdout } = await promisify(execFile)(process.execPath, [
        join(outDir, basename(findFile(result, /^main-.*\.js$/).path)),
      ]);

      return stdout.trim().split('\n');
    }

    it('does not block an entry that awaits a chunk sharing code with it', async () => {
      const result = await buildFixture({
        'src/main.ts': `
          import { shared } from './shared';
          console.log('main-start:' + shared.value);
          const config = await import('./config');
          console.log('main-done:' + config.value);
        `,
        'src/config.ts': `
          import { shared } from './shared';
          console.log('config');
          export const value = 'C' + shared.value;
        `,
        'src/shared.ts': `
          console.log('shared');
          export const shared = { value: 'S' };
        `,
      });

      expect(await run(result)).toEqual([
        'shared',
        'main-start:S',
        'config',
        'main-done:CS',
      ]);
    });

    it('does not block an entry that awaits work of a shared chunk', async () => {
      // The shape of `await bootstrapApplication(...)` with a lazy route that
      // is loaded before the bootstrap completes.
      const result = await buildFixture({
        'src/main.ts': `
          import { bootstrap } from './framework';
          console.log('main-start');
          console.log('main-done:' + (await bootstrap()));
        `,
        'src/framework.ts': `
          export const framework = { name: 'F' };
          export function bootstrap() {
            return import('./route').then((m) => m.route);
          }
        `,
        'src/route.ts': `
          import { framework } from './framework';
          console.log('route');
          export const route = 'R' + framework.name;
        `,
      });

      expect(await run(result)).toEqual([
        'main-start',
        'route',
        'main-done:RF',
      ]);
    });

    it('does not block a lazy chunk that awaits its own lazy chunk', async () => {
      const result = await buildFixture({
        'src/main.ts': `import('./feature').then((m) => console.log(m.feature));`,
        'src/feature.ts': `
          import { dep } from './feature-dep';
          const child = await import('./feature-child');
          export const feature = 'feature:' + dep.value + child.value;
        `,
        'src/feature-child.ts': `
          import { dep } from './feature-dep';
          export const value = 'child' + dep.value;
        `,
        'src/feature-dep.ts': `export const dep = { value: 'D' };`,
      });

      expect(await run(result)).toEqual(['feature:DchildD']);
    });

    it('does not block an entry that imports an awaiting chunk', async () => {
      // `setup` awaits and is a chunk of its own, since `other` imports it
      // too. `main` waits for it, so nothing `locale` needs may end in `main`.
      const result = await buildFixture({
        'src/main.ts': `
          import { locale } from './setup';
          import { shared } from './shared';
          console.log('main:' + locale + shared.value);
          import('./other').then((m) => console.log(m.other));
        `,
        'src/setup.ts': `
          const m = await import('./locale');
          export const locale = m.value;
        `,
        'src/locale.ts': `
          import { shared } from './shared';
          export const value = 'L' + shared.value;
        `,
        'src/shared.ts': `export const shared = { value: 'S' };`,
        'src/other.ts': `
          import { locale } from './setup';
          export const other = 'other:' + locale;
        `,
      });

      expect(await run(result)).toEqual(['main:LSS', 'other:LS']);
    });

    it('still merges the chunks around the awaiting chunk', async () => {
      const result = await buildFixture({
        'src/main.ts': `
          import { a } from './a';
          import { b } from './b';
          console.log(a, b, await import('./lazy'));
        `,
        'src/a.ts': `export const a = 'a' + Math.random();`,
        'src/b.ts': `export const b = 'b' + Math.random();`,
        'src/lazy.ts': `
          import { a } from './a';
          import { b } from './b';
          export const lazy = a + b;
          import('./lazy-2').then((m) => console.log(m.lazy2));
        `,
        'src/lazy-2.ts': `
          import { a } from './a';
          export const lazy2 = 'lazy2' + a;
        `,
      });

      // esbuild emits `a` and `b` as two chunks. They are merged into one,
      // which is not the chunk of the entry.
      expect(
        fileNames(result)
          .filter((name) => name.endsWith('.js'))
          .sort(),
      ).toEqual([
        expect.stringMatching(/^chunk-/),
        expect.stringMatching(/^lazy-2-/),
        expect.stringMatching(/^lazy-/),
        expect.stringMatching(/^main-/),
      ]);
    });
  });

  describe('stats', () => {
    it('prints a comparison of the output by default', async () => {
      await buildFixture(lazyRouteApp);

      expect(console.info).toHaveBeenCalledExactlyOnceWith(
        expect.stringContaining('Rebundle completed in'),
      );
    });

    it('prints nothing if the stats are turned off', async () => {
      const result = await buildFixture(lazyRouteApp, {
        pluginOptions: { stats: false },
      });

      expect(console.info).not.toHaveBeenCalled();
      expect(fileNames(result).filter((name) => name.endsWith('.js'))).toEqual([
        expect.stringMatching(/^main-/),
        expect.stringMatching(/^lazy-/),
      ]);
    });
  });

  it('does not add an error to a build that already failed', async () => {
    const failure = await buildFixture({
      'src/main.ts': `const = ;`,
    }).then(
      () => undefined,
      (error: BuildFailure) => error,
    );

    expect(failure?.errors.map((error) => error.pluginName)).toEqual(['']);
  });
});
