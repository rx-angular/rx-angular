import {
  build,
  type BuildFailure,
  type BuildOptions,
  type BuildResult,
  type Plugin,
} from 'esbuild';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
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

  /**
   * Runs a real esbuild build with the options the Angular application builder
   * uses for the browser bundle and the rebundle plugin attached.
   */
  async function buildFixture(
    files: Record<string, string>,
    options: FixtureOptions = {},
  ): Promise<FixtureResult> {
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

    return build({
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
    // `feature-dep` is only used by the feature, so it is merged into the
    // chunk of `feature.routes`, which `feature-child` then imports from.
    const result = await buildFixture({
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
    });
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
