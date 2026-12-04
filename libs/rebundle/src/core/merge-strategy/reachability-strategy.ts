import type { BundleGraph } from './contracts';
import { createDominatorTree } from './dominators';
import { getStaticClosure } from './graph-queries';
import type { MergeStrategy, OutputPath } from './types';

export function createReachabilityMergeGroups(
  entryPointChunk: OutputPath,
  graph: BundleGraph,
): MergeStrategy {
  const mergeGroups: MergeStrategy = new Map();
  const assigned = new Set<OutputPath>();
  const rootStaticClosure = getStaticClosure({ graph }, entryPointChunk);
  const dominatorTree = createDominatorTree(graph, entryPointChunk);

  mergeGroups.set(entryPointChunk, [entryPointChunk, ...rootStaticClosure]);
  assigned.add(entryPointChunk);

  for (const outputPath of rootStaticClosure) {
    assigned.add(outputPath);
  }

  // An entry point is visited before the entry points it loads, so that a
  // dependency goes to the outermost entry point it can be merged into.
  for (const entryPoint of dominatorTree.order) {
    if (
      entryPoint === entryPointChunk ||
      !graph.get(entryPoint)?.isEntryPoint
    ) {
      continue;
    }

    const chunks: OutputPath[] = [entryPoint];

    assigned.add(entryPoint);

    for (const outputPath of getStaticClosure({ graph }, entryPoint)) {
      // A dependency that is also reachable without loading the entry point
      // is shared with other parts of the application and stays on its own.
      if (
        assigned.has(outputPath) ||
        !dominatorTree.dominates(entryPoint, outputPath)
      ) {
        continue;
      }

      chunks.push(outputPath);
      assigned.add(outputPath);
    }

    mergeGroups.set(entryPoint, chunks);
  }

  return mergeGroups;
}
