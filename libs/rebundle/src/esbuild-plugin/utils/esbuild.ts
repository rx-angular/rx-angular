import type { BuildOptions, Metafile, OutputFile } from 'esbuild';
import { isAbsolute, join, posix, relative, sep } from 'node:path';
import type { OutputPath } from '../../core';

export function getAppEntryPoint(
  { absWorkingDir, entryPoints }: BuildOptions,
  { outputs }: Metafile,
): OutputPath {
  const entryFileName = pathToFileName(
    absWorkingDir,
    getEntryPointPath(entryPoints),
  );
  const chunkName = getChunkNameByEntryPoint(entryFileName, outputs);

  if (!chunkName) {
    throw new Error(`Could not find chunk for entry point "${entryFileName}".`);
  }

  return chunkName;
}

export function importsInEntryPoint(
  entryPoint: OutputPath,
  outputs: Metafile['outputs'],
): OutputPath[] {
  const visited = new Set<OutputPath>();
  const pending: OutputPath[] = [entryPoint];

  while (pending.length > 0) {
    const current = pending.pop();

    if (!current || visited.has(current)) {
      continue;
    }

    visited.add(current);

    const output = outputs[current];

    if (!output) {
      continue;
    }

    for (const imported of output.imports) {
      if (
        imported.kind === 'dynamic-import' ||
        imported.external ||
        !isJavaScriptOutputFile(imported.path)
      ) {
        continue;
      }

      if (!visited.has(imported.path)) {
        pending.push(imported.path);
      }
    }
  }

  return [...visited];
}

export function pathToFileName(
  absWorkingDir: BuildOptions['absWorkingDir'],
  path: OutputFile['path'],
): string {
  if (!absWorkingDir) {
    return path.replaceAll(sep, posix.sep);
  }

  return path.replace(absWorkingDir + sep, '').replaceAll(sep, posix.sep);
}

/**
 * Absolute path of an output, as esbuild reports it in `OutputFile.path`.
 *
 * rolldown gets the esbuild outputs as modules with this path as id, as if they
 * were written to the output directory. Paths that are relative to a module,
 * like the sources of its source map, resolve correctly that way.
 */
export function fileNameToPath(
  outputDir: BuildOptions['absWorkingDir'],
  fileName: string,
): string {
  return join(outputDir ?? process.cwd(), fileName);
}

/**
 * esbuild hashes are 8 characters of `[0-9A-Z]`. The Angular builder relies on
 * that form to find the name of an entry file (`main-7S5G3MDY.js` → `main`).
 */
const ESBUILD_HASH_SUFFIX = /-[0-9A-Z]{8}(?=\.js$)/;

export function hasEsbuildHash(fileName: string): boolean {
  return ESBUILD_HASH_SUFFIX.test(fileName);
}

export function replaceEsbuildHash(fileName: string, hash: string): string {
  return fileName.replace(ESBUILD_HASH_SUFFIX, `-${hash}`);
}

export function moduleIdToFileName(
  outputDir: BuildOptions['absWorkingDir'],
  moduleId: string,
): string {
  // Virtual modules like the rolldown runtime are not esbuild outputs.
  if (!isAbsolute(moduleId)) {
    return moduleId;
  }

  return relative(outputDir ?? process.cwd(), moduleId).replaceAll(
    sep,
    posix.sep,
  );
}

export function getEntryPointPath(
  entryPoints: BuildOptions['entryPoints'],
): string {
  if (!entryPoints) {
    throw new Error('Could not extract entryPoints from esbuild options.');
  }

  if (Array.isArray(entryPoints)) {
    if (entryPoints.length > 1) {
      throw new Error('Multiple entry points are not currently supported.');
    }

    const entryPoint = entryPoints[0];

    if (!entryPoint) {
      throw new Error('Entry points array is empty.');
    }

    if (typeof entryPoint === 'string') {
      return entryPoint;
    }

    return entryPoint.in;
  }

  if ('main' in entryPoints) {
    return entryPoints['main'];
  }

  throw new Error(
    'Could not extract the main entry point from esbuild options.',
  );
}

export function isJavaScriptOutputFile(path: string): path is OutputPath {
  return /\.(?:cjs|js|mjs)(?:\.map)?$/.test(path);
}

function getChunkNameByEntryPoint(
  entryPoint: string,
  outputs: Metafile['outputs'],
): OutputPath | undefined {
  return Object.keys(outputs).find(
    (chunkName): chunkName is OutputPath =>
      outputs[chunkName].entryPoint === entryPoint,
  );
}
