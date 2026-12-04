import type { BuildOptions, OutputFile } from 'esbuild';
import type { Plugin } from 'rolldown';
import {
  fileNameToModuleId,
  moduleIdToFileName,
  pathToFileName,
} from '../utils/esbuild';

export interface EsbuildOutputLoader {
  plugin: Plugin;
  /**
   * File names of the esbuild outputs rolldown loaded. Only these are replaced
   * by the rebundled chunks; every other output has to be kept as it is.
   */
  loadedFileNames: ReadonlySet<string>;
}

export function esbuildOutputLoaderPlugin(
  outputFiles: OutputFile[],
  { absWorkingDir, sourcemap, publicPath }: BuildOptions,
): EsbuildOutputLoader {
  const outputFileIndex = new Map(
    outputFiles.map((file, index) => [
      pathToFileName(absWorkingDir, file.path),
      index,
    ]),
  );
  const loadedFileNames = new Set<string>();

  return {
    loadedFileNames,
    plugin: {
      name: 'rebundle-esbuild-output-loader',
      resolveId(source) {
        const fileName = toOutputFileName(source, publicPath);

        if (outputFileIndex.has(fileName)) {
          return fileNameToModuleId(absWorkingDir, fileName);
        }

        // Anything that is not an esbuild output was left external by esbuild
        // (e.g. Angular's `externalDependencies`) and has to stay external.
        return { id: source, external: true };
      },
      load(moduleId) {
        const id = moduleIdToFileName(absWorkingDir, moduleId);

        loadedFileNames.add(id);

        const mapIndex = sourcemap
          ? outputFileIndex.get(`${id}.map`)
          : undefined;

        if (mapIndex !== undefined) {
          return {
            code: getCode(outputFiles, outputFileIndex, id),
            map: outputFiles[mapIndex].text,
          };
        }

        return getCode(outputFiles, outputFileIndex, id);
      },
    },
  };
}

/**
 * esbuild references its own chunks with relative specifiers
 * (`./chunk-ABCDEFGH.js`), or prefixed with the `publicPath` if one is set
 * (Angular's `deployUrl`). Every other specifier is matched as it is, so that
 * an external package whose last path segment equals a chunk name stays
 * external.
 */
function toOutputFileName(
  source: string,
  publicPath: BuildOptions['publicPath'],
): string {
  const isChunkReference =
    source.startsWith('./') ||
    source.startsWith('../') ||
    (!!publicPath && source.startsWith(publicPath));

  return isChunkReference ? (source.split('/').at(-1) ?? source) : source;
}

function getCode(
  outputFiles: OutputFile[],
  outputFileIndex: Map<string, number>,
  id: string,
): string {
  const index = outputFileIndex.get(id);

  if (typeof index !== 'number') {
    throw new Error(`Could not load esbuild output "${id}".`);
  }

  return outputFiles[index].text;
}
