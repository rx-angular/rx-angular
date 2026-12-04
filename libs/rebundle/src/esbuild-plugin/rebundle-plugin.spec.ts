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
