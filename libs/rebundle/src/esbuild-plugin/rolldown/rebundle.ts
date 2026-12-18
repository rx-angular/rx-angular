import {
  type OutputOptions,
  type Plugin,
  type PreRenderedChunk,
  rolldown,
  type RolldownOutput,
} from 'rolldown';
import type { MergeStrategy } from '../../core';
import {
  fileNameToPath,
  hasEsbuildHash,
  moduleIdToFileName,
  replaceEsbuildHash,
} from '../utils/esbuild';
import { rolldownCodeSplitting } from './advanced-chunks';

export interface RolldownRebundleOptions {
  entry: string;
  strategy: MergeStrategy;
  loaderPlugin: Plugin;
  sourcemap: OutputOptions['sourcemap'];
  /** Whether license comments have to stay in the rebundled chunks. */
  legalComments: boolean;
  /**
   * Directory the esbuild outputs are relative to. The source paths in the
   * source maps are relative to it and stay that way.
   */
  outputDir: string | undefined;
}

export async function rolldownRebundle({
  entry,
  strategy,
  loaderPlugin,
  sourcemap,
  legalComments,
  outputDir,
}: RolldownRebundleOptions): Promise<RolldownOutput['output']> {
  const bundle = await rolldown({
    input: [entry],
    plugins: [loaderPlugin],
    preserveEntrySignatures: false,
    logLevel: 'silent',
    optimization: {
      pifeForModuleWrappers: false,
    },
    experimental: {
      attachDebugInfo: 'none',
    },
  });

  const bundleOutput = await bundle.generate({
    dir: fileNameToPath(outputDir, ''),
    sourcemap,
    minify: true,
    comments: {
      legal: legalComments,
    },
    hashCharacters: 'base36',
    entryFileNames: entryFileName(entry),
    chunkFileNames: (chunk) => chunkFileName(chunk, strategy, outputDir),
    codeSplitting: rolldownCodeSplitting(strategy),
  });

  await bundle.close();

  return bundleOutput.output;
}

/**
 * The content of the entry chunk is the result of the rebundle, so the hash
 * esbuild gave it does not describe it anymore. A hashed entry gets a new hash
 * from rolldown; an entry without a hash keeps its name.
 */
function entryFileName(entry: string): OutputOptions['entryFileNames'] {
  return hasEsbuildHash(entry)
    ? replaceEsbuildHash(entry, '[hash]')
    : undefined;
}

/**
 * Chunks keep the name esbuild gave them, only the hash is replaced.
 *
 * A lazy chunk that other chunks were merged into is emitted as a merge group
 * without a facade module. Its name is the esbuild file name of the group
 * owner, which keeps the names of lazy routes (`namedChunks`).
 */
function chunkFileName(
  { facadeModuleId, name }: PreRenderedChunk,
  strategy: MergeStrategy,
  outputDir: string | undefined,
): string {
  const fileName = facadeModuleId
    ? moduleIdToFileName(outputDir, facadeModuleId)
    : strategy.has(name)
      ? name
      : undefined;

  if (!fileName) {
    return 'chunk-[hash].js';
  }

  return fileName.replace(getHashFromFileName(fileName), '[hash]');
}

function getHashFromFileName(name: string): string {
  return name.replace(/(\.js(\.map)?)$/, '').slice(-8);
}
