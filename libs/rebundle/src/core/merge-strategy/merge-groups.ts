import type { MergeStrategyContext, OutputPath } from './types';

/**
 * Records a merge group. Chunks that are already part of a group stay where
 * they are, since a chunk can only be merged into one group.
 *
 * If the owner already owns a group, that group is extended. This is what
 * lets strategies build on each other, like a targeted strategy that adds
 * chunks to the group the reachability strategy created for an entry point.
 */
export function assignMergeGroup(
  owner: OutputPath,
  chunks: OutputPath[],
  context: Pick<MergeStrategyContext, 'assigned' | 'mergeStrategy'>,
): void {
  const unassignedChunks = chunks.filter(
    (chunk) => !context.assigned.has(chunk),
  );
  const existingGroup = context.mergeStrategy.get(owner);

  if (existingGroup) {
    existingGroup.push(...unassignedChunks);
    markAssigned(unassignedChunks, context);

    return;
  }

  if (context.assigned.has(owner)) {
    throw new Error(
      `Merge group owner "${owner}" is already part of another merge group.`,
    );
  }

  if (!unassignedChunks.includes(owner)) {
    unassignedChunks.unshift(owner);
  }

  if (unassignedChunks.length <= 1) {
    return;
  }

  context.mergeStrategy.set(owner, unassignedChunks);
  markAssigned(unassignedChunks, context);
}

function markAssigned(
  chunks: OutputPath[],
  context: Pick<MergeStrategyContext, 'assigned'>,
): void {
  for (const chunk of chunks) {
    context.assigned.add(chunk);
  }
}
