import { getTransitiveStaticDependencies } from './graph';
import type { MergeStrategyContext, OutputPath } from './types';

export function getStaticClosure(
  context: Pick<MergeStrategyContext, 'graph'>,
  entryPointChunk: OutputPath,
): OutputPath[] {
  return getTransitiveStaticDependencies(context.graph, entryPointChunk).filter(
    (outputPath) => !context.graph.get(outputPath)?.isEntryPoint,
  );
}

/**
 * The static closure a targeted strategy may claim for an entry point.
 *
 * A lazy entry point usually imports chunks the application entry needs at
 * startup as well. Merging those into the group of the lazy entry point would
 * make the application entry import that group statically, which turns the
 * lazy code into startup code. They are left out, unless the application entry
 * itself is the target.
 */
export function getTargetedStaticClosure(
  context: Pick<MergeStrategyContext, 'graph' | 'entryPointChunk'>,
  targetChunk: OutputPath,
): OutputPath[] {
  const staticClosure = getStaticClosure(context, targetChunk);

  if (targetChunk === context.entryPointChunk) {
    return staticClosure;
  }

  const startupChunks = new Set(
    getStaticClosure(context, context.entryPointChunk),
  );

  return staticClosure.filter((outputPath) => !startupChunks.has(outputPath));
}
