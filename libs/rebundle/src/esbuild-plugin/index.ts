import type { BuildOptions, Plugin } from 'esbuild';
import type { OutputOptions } from 'rolldown';
import { type MergeStrategyConfig, mergeStrategyFactory } from '../core';
import { esbuildOutputLoaderPlugin } from './rolldown/esbuild-output-loader.plugin';
import { rolldownRebundle } from './rolldown/rebundle';
import { rolldownOutputsToEsbuildOutputs } from './rolldown/to-esbuild-outputs';
import {
  fileNameToPath,
  getAppEntryPoint,
  pathToFileName,
} from './utils/esbuild';
import { initialChunks } from './utils/initial-chunks';
import { createRebundleStats, formatRebundleStats } from './utils/stats';
import {
  findTopLevelAwaitChunks,
  includeStaticImporters,
  isolateTopLevelAwaitChunks,
} from './utils/top-level-await';

const INITIAL_CHUNKS_FILE = 'main-chunks.json';

export interface RebundlePluginOptions {
  mergeStrategy?: MergeStrategyConfig;
  /**
   * Prints a comparison of the JavaScript output before and after the
   * rebundle. Every output file is compressed to get its transfer size, which
   * takes a noticeable part of the time the plugin needs. Turn it off for
   * builds where nobody reads the table, like watch mode or CI.
   *
   * @default true
   */
  stats?: boolean;
}

export default function rebundlePlugin(
  options: RebundlePluginOptions = {},
): Plugin {
  return {
    name: 'rebundle',
    setup({ onEnd, initialOptions }) {
      onEnd(async (result) => {
        if (
          initialOptions.platform === 'node' ||
          initialOptions.define?.['ngServerMode'] === 'true'
        ) {
          return;
        }

        if (initialOptions.define?.['ngDevMode'] !== 'false') {
          return;
        }

        // A failed build has no usable outputs. Returning here keeps the
        // original errors free of a misleading follow-up error.
        if (result.errors.length > 0) {
          return;
        }

        if (!result.metafile) {
          throw new Error('Unable to extract metafile from esbuild result.');
        }

        if (!result.outputFiles) {
          throw new Error('Unable to extract outputFiles from esbuild result.');
        }

        const startTime = performance.now();
        const entryChunk = getAppEntryPoint(initialOptions, result.metafile);
        const originalMetafileOutputs = { ...result.metafile.outputs };
        const originalOutputFiles = [...result.outputFiles];
        const mergeStrategy = isolateTopLevelAwaitChunks(
          mergeStrategyFactory(
            entryChunk,
            result.metafile,
            options.mergeStrategy,
          ),
          includeStaticImporters(
            findTopLevelAwaitChunks(
              result.outputFiles,
              initialOptions.absWorkingDir,
            ),
            result.metafile.outputs,
          ),
        );
        const { plugin: loaderPlugin, loadedFileNames } =
          esbuildOutputLoaderPlugin(result.outputFiles, initialOptions);
        const rebundledOutput = await rolldownRebundle({
          entry: entryChunk,
          strategy: mergeStrategy,
          loaderPlugin,
          sourcemap: toRolldownSourcemap(initialOptions.sourcemap),
          // esbuild keeps license comments unless told otherwise. Angular
          // removes them only if it extracts the licenses into a file.
          legalComments: initialOptions.legalComments !== 'none',
          outputDir: initialOptions.absWorkingDir,
        });
        const { newMetafileOutputs, newOutputFiles, entryFileName } =
          rolldownOutputsToEsbuildOutputs(
            rebundledOutput,
            result.metafile,
            initialOptions.absWorkingDir,
          );
        // Only the outputs rolldown loaded are replaced. Everything else, such
        // as web worker bundles, is not reachable from the entry through
        // imports and has to be passed on untouched.
        const isReplaced = (fileName: string) =>
          loadedFileNames.has(fileName) ||
          (fileName.endsWith('.map') &&
            loadedFileNames.has(fileName.slice(0, -'.map'.length)));
        const preservedOutputFiles = result.outputFiles.filter(
          (file) =>
            !isReplaced(
              pathToFileName(initialOptions.absWorkingDir, file.path),
            ),
        );
        const preservedMetafileOutputs = Object.fromEntries(
          Object.entries(result.metafile.outputs).filter(
            ([outputPath]) => !isReplaced(outputPath),
          ),
        );

        result.outputFiles = [...preservedOutputFiles, ...newOutputFiles];
        result.metafile.outputs = {
          ...preservedMetafileOutputs,
          ...newMetafileOutputs,
        };

        const { initialChunksFile, initialChunksFileMeta } = initialChunks(
          entryFileName,
          newMetafileOutputs,
          fileNameToPath(initialOptions.absWorkingDir, INITIAL_CHUNKS_FILE),
        );

        result.outputFiles.push(initialChunksFile);
        result.metafile.outputs[INITIAL_CHUNKS_FILE] = initialChunksFileMeta;

        if (options.stats === false) {
          return;
        }

        const stats = createRebundleStats(
          {
            entryChunk,
            metafileOutputs: originalMetafileOutputs,
            outputFiles: originalOutputFiles,
          },
          {
            entryChunk: entryFileName,
            metafileOutputs: result.metafile.outputs,
            outputFiles: result.outputFiles,
          },
        );

        // The reported time includes the time it took to create the stats.
        console.info(
          formatRebundleStats({
            ...stats,
            durationMs: performance.now() - startTime,
          }),
        );
      });
    },
  };
}

/**
 * Carries the source map mode of the esbuild build over to rolldown. Angular
 * uses `external` for hidden source maps, which must not be linked.
 */
function toRolldownSourcemap(
  sourcemap: BuildOptions['sourcemap'],
): OutputOptions['sourcemap'] {
  return sourcemap === 'external' ? 'hidden' : Boolean(sourcemap);
}
