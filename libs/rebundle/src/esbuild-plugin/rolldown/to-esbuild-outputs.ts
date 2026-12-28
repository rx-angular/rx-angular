import type { BuildOptions, Metafile, OutputFile } from 'esbuild';
import { basename } from 'node:path';
import type { OutputChunk, RolldownOutput } from 'rolldown';
import { fileNameToPath, moduleIdToFileName } from '../utils/esbuild';
import { toEsbuildOutputFile } from '../utils/output-file';

export interface EsbuildOutputs {
  newMetafileOutputs: Metafile['outputs'];
  newOutputFiles: OutputFile[];
  /** File name of the rebundled entry chunk. */
  entryFileName: string;
}

export function rolldownOutputsToEsbuildOutputs(
  rolldownOutput: RolldownOutput['output'],
  { outputs }: Metafile,
  outputDir: BuildOptions['absWorkingDir'],
): EsbuildOutputs {
  const newMetafileOutputs: Metafile['outputs'] = {};
  const newOutputFiles: OutputFile[] = [];
  const outputsByFilename = createOutputsByFilename(outputs);
  const chunks = rolldownOutput.filter((output) => output.type === 'chunk');
  const renameEntry = createEntryRename(chunks);
  const chunkFileNames = new Set(
    chunks.map((chunk) => renameEntry(chunk.fileName)),
  );
  const toFileName = (moduleId: string) =>
    moduleIdToFileName(outputDir, moduleId);
  const facadeFileNames = new Set(
    chunks.flatMap((chunk) =>
      chunk.facadeModuleId ? [toFileName(chunk.facadeModuleId)] : [],
    ),
  );
  let entryFileName: string | undefined;

  for (const chunk of chunks) {
    const fileName = renameEntry(chunk.fileName);
    const imports = chunk.imports.map(renameEntry);
    const dynamicImports = chunk.dynamicImports.map(renameEntry);
    // Only chunks that reference the entry contain its file name.
    const referencesEntry =
      fileName !== chunk.fileName ||
      imports.some((path, index) => path !== chunk.imports[index]) ||
      dynamicImports.some(
        (path, index) => path !== chunk.dynamicImports[index],
      );
    const moduleFileNames = chunk.moduleIds.map(toFileName);
    const file = toEsbuildOutputFile(
      fileNameToPath(outputDir, fileName),
      referencesEntry ? renameEntry(chunk.code) : chunk.code,
    );

    if (chunk.isEntry) {
      entryFileName = fileName;
    }

    newOutputFiles.push(file);
    newMetafileOutputs[fileName] = {
      bytes: file.contents.length,
      imports: mergeImports(imports, dynamicImports, chunkFileNames),
      inputs: mergeInputs(
        moduleFileNames.map((moduleFileName) =>
          getInputsForModule(moduleFileName, outputs, outputsByFilename),
        ),
      ),
      exports: chunk.exports,
    };

    const entryModuleFileName = chunk.facadeModuleId
      ? toFileName(chunk.facadeModuleId)
      : getGroupOwner(chunk.name, moduleFileNames, facadeFileNames);

    if (entryModuleFileName) {
      newMetafileOutputs[fileName].entryPoint = getOutputForModule(
        entryModuleFileName,
        outputs,
        outputsByFilename,
      )?.entryPoint;
    }

    if (chunk.map && chunk.sourcemapFileName) {
      const mapFileName = renameEntry(chunk.sourcemapFileName);
      const map = chunk.map.toString();
      const mapFile = toEsbuildOutputFile(
        fileNameToPath(outputDir, mapFileName),
        fileName !== chunk.fileName ? renameEntry(map) : map,
      );

      newOutputFiles.push(mapFile);
      newMetafileOutputs[mapFileName] = {
        imports: [],
        exports: [],
        inputs: {},
        bytes: mapFile.contents.length,
      };
    }
  }

  if (!entryFileName) {
    throw new Error('Could not find the entry chunk in the rebundled output.');
  }

  return { newMetafileOutputs, newOutputFiles, entryFileName };
}

/**
 * rolldown has no hash alphabet that matches the one of esbuild, which the
 * Angular builder expects for entry files (see `hasEsbuildHash`). The hash of
 * the entry chunk is therefore converted to upper case, in its file name and
 * in every reference to it. The alphabet rolldown uses has no upper case
 * characters, so this cannot turn two different hashes into the same one.
 *
 * Returns a function that applies the new name to a text.
 */
function createEntryRename(chunks: OutputChunk[]): (text: string) => string {
  const entry = chunks.find((chunk) => chunk.isEntry);
  const hash = entry?.fileName.match(/-([0-9a-z]{8})\.js$/)?.[1];

  if (!entry || !hash || hash === hash.toUpperCase()) {
    return (text) => text;
  }

  const from = entry.fileName;
  const to = from.replace(`-${hash}.js`, `-${hash.toUpperCase()}.js`);

  return (text) => text.replaceAll(from, to);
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
