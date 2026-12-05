import type { OutputFile } from 'esbuild';
import { createHash } from 'node:crypto';

/**
 * Creates an output file the way esbuild reports it: with an absolute path
 * and a hash of its contents. The Angular builder compares the hash to find
 * the files that changed between two builds.
 */
export function toEsbuildOutputFile(path: string, code: string): OutputFile {
  const contents = new TextEncoder().encode(code);

  return {
    path,
    contents,
    hash: createHash('sha256').update(contents).digest('base64'),
    get text() {
      return new TextDecoder().decode(this.contents);
    },
  };
}
