import type { BundleGraph, OutputPath } from './contracts';

export interface DominatorTree {
  /**
   * All outputs in reverse post-order of a depth-first traversal from the
   * root: an output comes before the outputs it imports, cycles aside.
   */
  order: OutputPath[];
  /**
   * Whether every path from the root to `output` leads through `dominator`.
   * An output dominates itself.
   */
  dominates(dominator: OutputPath, output: OutputPath): boolean;
}

/**
 * Computes the dominator tree of the bundle graph with the algorithm of
 * Cooper, Harvey and Kennedy ("A Simple, Fast Dominance Algorithm").
 *
 * It answers "is this output only reachable through that entry point" for
 * every pair of outputs after a single pass over the graph, instead of one
 * graph traversal per entry point.
 */
export function createDominatorTree(
  graph: BundleGraph,
  root: OutputPath,
): DominatorTree {
  const order = getReversePostOrder(graph, root);
  const index = new Map(order.map((outputPath, i) => [outputPath, i]));
  const immediateDominators = getImmediateDominators(
    getPredecessors(graph, order, index),
  );
  const { start, size } = getSubtreeRanges(immediateDominators);

  return {
    order,
    dominates(dominator, output) {
      const a = index.get(dominator);
      const b = index.get(output);

      if (a === undefined || b === undefined) {
        return false;
      }

      // `output` is dominated if it is part of the subtree of `dominator`.
      return start[a] <= start[b] && start[b] < start[a] + size[a];
    },
  };
}

function getReversePostOrder(
  graph: BundleGraph,
  root: OutputPath,
): OutputPath[] {
  const postOrder: OutputPath[] = [];
  const visited = new Set<OutputPath>([root]);
  // Iterative, since the import chains of a large application can be deeper
  // than the call stack allows.
  const stack: { outputPath: OutputPath; nextImport: number }[] = [
    { outputPath: root, nextImport: 0 },
  ];

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const imports = getImports(graph, current.outputPath);

    if (current.nextImport === imports.length) {
      postOrder.push(current.outputPath);
      stack.pop();
      continue;
    }

    const imported = imports[current.nextImport++].path;

    if (!visited.has(imported)) {
      visited.add(imported);
      stack.push({ outputPath: imported, nextImport: 0 });
    }
  }

  return postOrder.reverse();
}

function getPredecessors(
  graph: BundleGraph,
  order: OutputPath[],
  index: Map<OutputPath, number>,
): number[][] {
  const predecessors: number[][] = order.map(() => []);

  order.forEach((outputPath, i) => {
    for (const imported of getImports(graph, outputPath)) {
      const importedIndex = index.get(imported.path);

      if (importedIndex !== undefined) {
        predecessors[importedIndex].push(i);
      }
    }
  });

  return predecessors;
}

/**
 * Outputs are identified by their position in the reverse post-order, the
 * root is `0`. The immediate dominator of an output always has a smaller
 * position than the output itself.
 */
function getImmediateDominators(predecessors: number[][]): Int32Array {
  const UNDEFINED = -1;
  const immediateDominators = new Int32Array(predecessors.length).fill(
    UNDEFINED,
  );
  const intersect = (a: number, b: number): number => {
    while (a !== b) {
      while (a > b) {
        a = immediateDominators[a];
      }

      while (b > a) {
        b = immediateDominators[b];
      }
    }

    return a;
  };
  let changed = true;

  immediateDominators[0] = 0;

  while (changed) {
    changed = false;

    for (let i = 1; i < predecessors.length; i++) {
      let dominator = UNDEFINED;

      for (const predecessor of predecessors[i]) {
        if (immediateDominators[predecessor] === UNDEFINED) {
          continue;
        }

        dominator =
          dominator === UNDEFINED
            ? predecessor
            : intersect(predecessor, dominator);
      }

      if (dominator !== immediateDominators[i]) {
        immediateDominators[i] = dominator;
        changed = true;
      }
    }
  }

  return immediateDominators;
}

/**
 * Numbers the outputs so that every subtree of the dominator tree is one
 * continuous range: `start[i]` up to `start[i] + size[i]`. A dominance check
 * is a range check that way, independent of the depth of the tree.
 */
function getSubtreeRanges(immediateDominators: Int32Array): {
  start: Int32Array;
  size: Int32Array;
} {
  const count = immediateDominators.length;
  const size = new Int32Array(count).fill(1);
  const start = new Int32Array(count);
  const nextChildStart = new Int32Array(count);

  // Children have a larger position than their parent, so a pass from the end
  // sees the complete subtree of an output before the output itself.
  for (let i = count - 1; i > 0; i--) {
    size[immediateDominators[i]] += size[i];
  }

  if (count > 0) {
    nextChildStart[0] = 1;
  }

  for (let i = 1; i < count; i++) {
    const parent = immediateDominators[i];

    start[i] = nextChildStart[parent];
    nextChildStart[parent] += size[i];
    nextChildStart[i] = start[i] + 1;
  }

  return { start, size };
}

function getImports(graph: BundleGraph, outputPath: OutputPath) {
  const node = graph.get(outputPath);

  if (!node) {
    throw new Error(
      `Output "${outputPath}" does not exist in the bundle graph.`,
    );
  }

  return node.imports;
}
