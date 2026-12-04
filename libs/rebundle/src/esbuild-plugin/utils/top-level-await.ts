import type { BuildOptions, OutputFile } from 'esbuild';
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
 * Takes chunks with top-level await out of the merge groups.
 *
 * A module that awaits at the top level blocks every module that statically
 * imports its chunk. If the awaited work loads a lazy chunk that imports code
 * which was merged into the awaiting chunk, both wait for each other and the
 * application never finishes loading. esbuild and the default chunking of
 * rolldown do not produce such a cycle, only a merge group can. The rest of a
 * group is still merged, under a new owner if the owner was taken out.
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
