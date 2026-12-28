import type { BuildOptions, Metafile, OutputFile } from 'esbuild';
import { parseAst } from 'rolldown/parseAst';
import type { MergeStrategy, OutputPath } from '../../core';
import { isJavaScriptOutputFile, pathToFileName } from './esbuild';

/**
 * Finds the esbuild outputs that contain top-level await.
 *
 * Only outputs containing the word `await` are parsed, which are very few in a
 * typical build.
 */
export function findTopLevelAwaitChunks(
  outputFiles: OutputFile[],
  absWorkingDir: BuildOptions['absWorkingDir'],
): Set<OutputPath> {
  const chunks = new Set<OutputPath>();

  for (const file of outputFiles) {
    const fileName = pathToFileName(absWorkingDir, file.path);

    if (
      isJavaScriptOutputFile(fileName) &&
      !fileName.endsWith('.map') &&
      hasTopLevelAwait(file.text)
    ) {
      chunks.add(fileName);
    }
  }

  return chunks;
}

export function hasTopLevelAwait(code: string): boolean {
  if (!code.includes('await')) {
    return false;
  }

  // Outputs of esbuild are always modules, also without imports or exports.
  return containsTopLevelAwait(parseAst(code, { sourceType: 'module' }).body);
}

/**
 * Adds the chunks that statically import one of the given chunks, directly or
 * through other chunks. A chunk that imports an awaiting chunk waits for it,
 * so it blocks its own importers in the same way.
 */
export function includeStaticImporters(
  chunks: ReadonlySet<OutputPath>,
  outputs: Metafile['outputs'],
): Set<OutputPath> {
  const blocking = new Set(chunks);

  if (blocking.size === 0) {
    return blocking;
  }

  const importers = new Map<string, OutputPath[]>();

  for (const [outputPath, output] of Object.entries(outputs)) {
    if (!isJavaScriptOutputFile(outputPath) || outputPath.endsWith('.map')) {
      continue;
    }

    for (const imported of output.imports) {
      if (imported.kind !== 'import-statement' || imported.external) {
        continue;
      }

      const importersOfChunk = importers.get(imported.path);

      if (importersOfChunk) {
        importersOfChunk.push(outputPath);
      } else {
        importers.set(imported.path, [outputPath]);
      }
    }
  }

  const pending = [...blocking];

  for (let chunk = pending.pop(); chunk; chunk = pending.pop()) {
    for (const importer of importers.get(chunk) ?? []) {
      if (!blocking.has(importer)) {
        blocking.add(importer);
        pending.push(importer);
      }
    }
  }

  return blocking;
}

/**
 * Takes chunks that wait for a top-level await out of the merge groups: the
 * chunks that await themselves and the chunks that statically import them
 * (see `includeStaticImporters`).
 *
 * Such a chunk blocks every module that statically imports it. If the awaited
 * work loads a lazy chunk that imports code which was merged into the blocking
 * chunk, both wait for each other and the application never finishes loading.
 * esbuild and the default chunking of rolldown do not produce such a cycle,
 * only a merge group can. The rest of a group is still merged, under a new
 * owner if the owner was taken out.
 */
export function isolateTopLevelAwaitChunks(
  strategy: MergeStrategy,
  topLevelAwaitChunks: ReadonlySet<OutputPath>,
): MergeStrategy {
  if (topLevelAwaitChunks.size === 0) {
    return strategy;
  }

  const isolated: MergeStrategy = new Map();

  for (const [owner, chunks] of strategy) {
    const merged = chunks.filter((chunk) => !topLevelAwaitChunks.has(chunk));

    for (const chunk of chunks) {
      if (topLevelAwaitChunks.has(chunk)) {
        isolated.set(chunk, [chunk]);
      }
    }

    if (merged.length > 0) {
      isolated.set(topLevelAwaitChunks.has(owner) ? merged[0] : owner, merged);
    }
  }

  return isolated;
}

const FUNCTION_TYPES = new Set([
  'ArrowFunctionExpression',
  'FunctionDeclaration',
  'FunctionExpression',
]);

/**
 * Looks for an `await` that is not inside of a function. The body of a
 * function is not searched, an `await` in there belongs to that function.
 */
function containsTopLevelAwait(node: unknown): boolean {
  if (Array.isArray(node)) {
    return node.some(containsTopLevelAwait);
  }

  if (!isNode(node)) {
    return false;
  }

  if (FUNCTION_TYPES.has(node.type)) {
    return false;
  }

  if (
    node.type === 'AwaitExpression' ||
    (node.type === 'ForOfStatement' && node['await'] === true) ||
    (node.type === 'VariableDeclaration' && node['kind'] === 'await using')
  ) {
    return true;
  }

  return Object.values(node).some(containsTopLevelAwait);
}

function isNode(
  value: unknown,
): value is { type: string; [key: string]: unknown } {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { type?: unknown }).type === 'string'
  );
}
