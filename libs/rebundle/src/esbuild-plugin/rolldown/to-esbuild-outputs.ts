import type { BuildOptions, Metafile, OutputFile } from 'esbuild';
import { basename } from 'node:path';
import type { OutputChunk, RolldownOutput } from 'rolldown';
import { moduleIdToFileName } from '../utils/esbuild';
import { toEsbuildOutputFile } from '../utils/output-file';

export function rolldownOutputsToEsbuildOutputs(
  rolldownOutput: RolldownOutput['output'],
  { outputs }: Metafile,
  outputDir: BuildOptions['absWorkingDir'],
): {
  newMetafileOutputs: Metafile['outputs'];
  newOutputFiles: OutputFile[];
} {
  const newMetafileOutputs: Metafile['outputs'] = {};
  const newOutputFiles: OutputFile[] = [];
  const outputsByFilename = createOutputsByFilename(outputs);
  const chunkFileNames = new Set(
    rolldownOutput
      .filter((output) => output.type === 'chunk')
      .map((output) => output.fileName),
  );

  const toFileName = (moduleId: string) =>
    moduleIdToFileName(outputDir, moduleId);
  const facadeFileNames = new Set(
    rolldownOutput.flatMap((output) =>
      output.type === 'chunk' && output.facadeModuleId
        ? [toFileName(output.facadeModuleId)]
        : [],
    ),
  );

  for (const output of rolldownOutput) {
    if (output.type !== 'chunk') {
      continue;
    }

    const moduleFileNames = output.moduleIds.map(toFileName);
    const file = toEsbuildOutputFile(
      output.fileName,
      output.code,
      getHashFromFileName(output.fileName),
    );

    newOutputFiles.push(file);
    newMetafileOutputs[output.fileName] = {
      bytes: file.contents.length,
      imports: mergeImports(
        output.imports,
        output.dynamicImports,
        chunkFileNames,
      ),
      inputs: mergeInputs(
        moduleFileNames.map((fileName) =>
          getInputsForModule(fileName, outputs, outputsByFilename),
        ),
      ),
      exports: output.exports,
    };

    const entryFileName = output.facadeModuleId
      ? toFileName(output.facadeModuleId)
      : getGroupOwner(output.name, moduleFileNames, facadeFileNames);

    if (entryFileName) {
      newMetafileOutputs[output.fileName].entryPoint = getOutputForModule(
        entryFileName,
        outputs,
        outputsByFilename,
      )?.entryPoint;
    }

    addSourceMapOutput(output, newMetafileOutputs, newOutputFiles);
  }

  return { newMetafileOutputs, newOutputFiles };
}

/**
 * A lazy chunk that other chunks were merged into is emitted as a merge group
 * without a facade module. The group is named after its owner, so the owner is
 * the entry of the chunk as long as it is part of it and has no facade of its
 * own.
 */
function getGroupOwner(
  chunkName: string,
  moduleFileNames: string[],
  facadeFileNames: ReadonlySet<string>,
): string | undefined {
  return moduleFileNames.includes(chunkName) && !facadeFileNames.has(chunkName)
    ? chunkName
    : undefined;
}

function createOutputsByFilename(
  outputs: Metafile['outputs'],
): Map<string, Metafile['outputs'][string]> {
  return new Map(
    Object.entries(outputs).map(([outputPath, output]) => [
      basename(outputPath),
      output,
    ]),
  );
}

function getInputsForModule(
  moduleId: string,
  outputs: Metafile['outputs'],
  outputsByFilename: Map<string, Metafile['outputs'][string]>,
): Metafile['outputs'][string]['inputs'] {
  const output = getOutputForModule(moduleId, outputs, outputsByFilename);

  if (output) {
    return output.inputs;
  }

  return {
    [moduleId]: {
      bytesInOutput: 0,
    },
  };
}

function getOutputForModule(
  moduleId: string,
  outputs: Metafile['outputs'],
  outputsByFilename: Map<string, Metafile['outputs'][string]>,
): Metafile['outputs'][string] | undefined {
  return outputs[moduleId] ?? outputsByFilename.get(basename(moduleId));
}

type OutputImport = Metafile['outputs'][string]['imports'][number];

function mergeImports(
  imports: OutputChunk['imports'],
  dynamicImports: OutputChunk['dynamicImports'],
  chunkFileNames: ReadonlySet<string>,
): OutputImport[] {
  // Imports that do not point to an emitted chunk are external. Angular reads
  // the `external` flag to keep them out of its initial file analysis.
  const toImport = (path: string, kind: OutputImport['kind']): OutputImport =>
    chunkFileNames.has(path) ? { path, kind } : { path, kind, external: true };

  return [
    ...imports.map((path) => toImport(path, 'import-statement')),
    ...dynamicImports.map((path) => toImport(path, 'dynamic-import')),
  ];
}

function mergeInputs(
  chunkInputs: Metafile['outputs'][string]['inputs'][],
): Metafile['outputs'][string]['inputs'] {
  const inputs: Metafile['outputs'][string]['inputs'] = {};

  for (const chunkInput of chunkInputs) {
    for (const [key, value] of Object.entries(chunkInput)) {
      if (Object.prototype.hasOwnProperty.call(inputs, key)) {
        inputs[key].bytesInOutput += value.bytesInOutput;
      } else {
        inputs[key] = value;
      }
    }
  }

  return inputs;
}

function addSourceMapOutput(
  output: OutputChunk,
  newMetafileOutputs: Metafile['outputs'],
  newOutputFiles: OutputFile[],
): void {
  if (!output.map || !output.sourcemapFileName) {
    return;
  }

  const mapFile = toEsbuildOutputFile(
    output.sourcemapFileName,
    output.map.toString(),
    getHashFromFileName(output.sourcemapFileName),
  );

  newOutputFiles.push(mapFile);
  newMetafileOutputs[output.sourcemapFileName] = {
    imports: [],
    exports: [],
    inputs: {},
    bytes: mapFile.contents.length,
  };
}

function getHashFromFileName(name: string): string {
  return name.replace(/(\.js(\.map)?)$/, '').slice(-8);
}
