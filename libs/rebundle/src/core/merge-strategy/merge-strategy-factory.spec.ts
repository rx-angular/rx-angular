import type { Metafile } from 'esbuild';
import {
  mergeStrategyFactory,
  STRATEGY_TYPE,
  type StrategyDefinition,
} from './index';

describe('mergeStrategyFactory', () => {
  it('applies the default reachability strategy', () => {
    const metafile = createMetafile({
      'dist/main.js': output({
        entryPoint: 'src/main.ts',
        imports: [
          importStatement('dist/shared.js'),
          dynamicImport('dist/feature.js'),
        ],
      }),
      'dist/shared.js': output(),
      'dist/feature.js': output({
        entryPoint: 'src/feature.ts',
        imports: [importStatement('dist/feature-dep.js')],
      }),
      'dist/feature-dep.js': output(),
      'dist/styles.css': output(),
    });

    expect(toEntries(mergeStrategyFactory('dist/main.js', metafile))).toEqual([
      ['dist/main.js', ['dist/main.js', 'dist/shared.js']],
      ['dist/feature.js', ['dist/feature.js', 'dist/feature-dep.js']],
    ]);
  });

  it('applies a static closure strategy and keeps remaining chunks standalone', () => {
    const metafile = createMetafile({
      'dist/main.js': output({
        entryPoint: 'src/main.ts',
        imports: [
          importStatement('dist/shared.js'),
          dynamicImport('dist/feature.js'),
        ],
      }),
      'dist/shared.js': output(),
      'dist/feature.js': output({
        entryPoint: 'src/feature.ts',
        imports: [importStatement('dist/feature-dep.js')],
      }),
      'dist/feature-dep.js': output(),
    });

    expect(
      toEntries(
        mergeStrategyFactory('dist/main.js', metafile, {
          name: 'feature',
          strategies: [
            {
              label: 'feature closure',
              type: STRATEGY_TYPE.STATIC_CLOSURE,
              entryPoint: 'src/feature.ts',
            },
          ],
        }),
      ),
    ).toEqual([
      ['dist/feature.js', ['dist/feature.js', 'dist/feature-dep.js']],
      ['dist/main.js', ['dist/main.js']],
      ['dist/shared.js', ['dist/shared.js']],
    ]);
  });

  it('applies a common strategy for selected entry point static closures', () => {
    const metafile = createMetafile({
      'dist/main.js': output({
        entryPoint: 'src/main.ts',
        imports: [
          dynamicImport('dist/admin.js'),
          dynamicImport('dist/settings.js'),
        ],
      }),
      'dist/admin.js': output({
        entryPoint: 'src/admin.ts',
        imports: [
          importStatement('dist/common-a.js'),
          importStatement('dist/common-b.js'),
        ],
      }),
      'dist/settings.js': output({
        entryPoint: 'src/settings.ts',
        imports: [
          importStatement('dist/common-a.js'),
          importStatement('dist/common-b.js'),
        ],
      }),
      'dist/common-a.js': output(),
      'dist/common-b.js': output(),
    });

    expect(
      toEntries(
        mergeStrategyFactory('dist/main.js', metafile, {
          name: 'common',
          strategies: [
            {
              label: 'admin settings common',
              type: STRATEGY_TYPE.COMMON,
              entryPoints: ['src/admin.ts', 'src/settings.ts'],
            },
          ],
        }),
      ),
    ).toEqual([
      ['dist/common-a.js', ['dist/common-a.js', 'dist/common-b.js']],
      ['dist/main.js', ['dist/main.js']],
      ['dist/admin.js', ['dist/admin.js']],
      ['dist/settings.js', ['dist/settings.js']],
    ]);
  });

  it('rejects a graph where the same output is imported statically and dynamically', () => {
    const metafile = createMetafile({
      'dist/main.js': output({
        entryPoint: 'src/main.ts',
        imports: [
          importStatement('dist/shared.js'),
          dynamicImport('dist/shared.js'),
        ],
      }),
      'dist/shared.js': output(),
    });

    expect(() => mergeStrategyFactory('dist/main.js', metafile)).toThrow(
      'imports "dist/shared.js" as both "import-statement" and "dynamic-import"',
    );
  });
});

describe('mergeStrategyFactory with combined strategies', () => {
  // A feature route with a lazy child next to a second route:
  //
  //   main            → core              main ⇢ admin, settings
  //   admin           → core, ui, admin-service      admin ⇢ admin-detail
  //   admin-detail    → admin-service
  //   settings        → core, ui
  const metafile = createMetafile({
    'main.js': output({
      entryPoint: 'src/main.ts',
      imports: [
        importStatement('core.js'),
        dynamicImport('admin.js'),
        dynamicImport('settings.js'),
      ],
    }),
    'core.js': output(),
    'ui.js': output(),
    'admin.js': output({
      entryPoint: 'src/admin.routes.ts',
      imports: [
        importStatement('core.js'),
        importStatement('ui.js'),
        importStatement('admin-service.js'),
        dynamicImport('admin-detail.js'),
      ],
    }),
    'admin-service.js': output(),
    'admin-detail.js': output({
      entryPoint: 'src/admin-detail.ts',
      imports: [importStatement('admin-service.js')],
    }),
    'settings.js': output({
      entryPoint: 'src/settings.routes.ts',
      imports: [importStatement('core.js'), importStatement('ui.js')],
    }),
  });
  const reachability = {
    label: 'default reachability',
    type: STRATEGY_TYPE.REACHABILITY,
  } as const;
  const adminClosure = {
    label: 'admin route closure',
    type: STRATEGY_TYPE.STATIC_CLOSURE,
    entryPoint: 'src/admin.routes.ts',
  } as const;
  const adminSettingsCommon = {
    label: 'admin settings common',
    type: STRATEGY_TYPE.COMMON,
    entryPoints: ['src/admin.routes.ts', 'src/settings.routes.ts'],
  } as const;

  /** The groups that merge chunks; chunks on their own are left out. */
  function mergeGroups(strategies: StrategyDefinition[]) {
    return Object.fromEntries(
      toEntries(
        mergeStrategyFactory('main.js', metafile, { name: 'test', strategies }),
      ).filter(([, chunks]) => chunks.length > 1),
    );
  }

  it('groups by reachability', () => {
    expect(mergeGroups([reachability])).toEqual({
      'main.js': ['main.js', 'core.js'],
      'admin.js': ['admin.js', 'admin-service.js'],
    });
  });

  it('extends the group of an entry point with its static closure', () => {
    expect(mergeGroups([reachability, adminClosure])).toEqual({
      'main.js': ['main.js', 'core.js'],
      'admin.js': ['admin.js', 'admin-service.js', 'ui.js'],
    });
  });

  it('applies reachability after a static closure', () => {
    expect(mergeGroups([adminClosure, reachability])).toEqual({
      'main.js': ['main.js', 'core.js'],
      'admin.js': ['admin.js', 'ui.js', 'admin-service.js'],
    });
  });

  it('applies a common strategy after reachability', () => {
    // `ui.js` is the only chunk left for the common group, which is no merge.
    expect(mergeGroups([reachability, adminSettingsCommon])).toEqual({
      'main.js': ['main.js', 'core.js'],
      'admin.js': ['admin.js', 'admin-service.js'],
    });
  });

  it('applies reachability after a common strategy', () => {
    expect(mergeGroups([adminSettingsCommon, reachability])).toEqual({
      'main.js': ['main.js', 'core.js'],
      'ui.js': ['ui.js', 'admin-service.js'],
    });
  });

  it('applies a static closure after a common strategy', () => {
    expect(mergeGroups([adminSettingsCommon, adminClosure])).toEqual({
      'ui.js': ['ui.js', 'admin-service.js'],
    });
  });

  it('keeps startup chunks out of the group of a lazy entry point', () => {
    // `core.js` is needed by `main.js`. As part of a lazy group, the lazy
    // group would be loaded at startup.
    expect(mergeGroups([adminClosure])).toEqual({
      'admin.js': ['admin.js', 'ui.js', 'admin-service.js'],
    });
    expect(mergeGroups([adminSettingsCommon])).toEqual({
      'ui.js': ['ui.js', 'admin-service.js'],
    });
  });

  it('keeps startup chunks out of a common group that names the application entry', () => {
    expect(
      mergeGroups([
        {
          label: 'main admin common',
          type: STRATEGY_TYPE.COMMON,
          entryPoints: ['src/main.ts', 'src/admin.routes.ts'],
        },
      ]),
    ).toEqual({
      'ui.js': ['ui.js', 'admin-service.js'],
    });
  });

  it('merges the startup chunks into the application entry on request', () => {
    expect(
      mergeGroups([
        {
          label: 'main closure',
          type: STRATEGY_TYPE.STATIC_CLOSURE,
          entryPoint: 'src/main.ts',
        },
        adminClosure,
      ]),
    ).toEqual({
      'main.js': ['main.js', 'core.js'],
      'admin.js': ['admin.js', 'ui.js', 'admin-service.js'],
    });
  });

  it('applies the same strategy twice', () => {
    expect(mergeGroups([adminClosure, adminClosure])).toEqual(
      mergeGroups([adminClosure]),
    );
  });
});

function createMetafile(outputs: Metafile['outputs']): Metafile {
  return {
    inputs: {},
    outputs,
  };
}

function output(options: Partial<Metafile['outputs'][string]> = {}) {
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
