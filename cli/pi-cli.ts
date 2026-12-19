/**
 * Locate the bundled pi CLI. The interactive entrypoints (`vargos chat`, `vargos config`)
 * spawn it directly; a global install falls back to `pi` on PATH.
 */

import { existsSync } from 'node:fs';
import path from 'node:path';

export interface PiCli {
  /** Executable to spawn. */
  bin: string;
  /** Arguments the executable needs before any caller-supplied ones. */
  args: string[];
}

/**
 * A bundled `dist/cli.js` is a node script, so it runs under `node`. The PATH fallback is an
 * executable in its own right — passing it to `node` would resolve a file named `pi`.
 */
export function resolvePiCli(startDir: string): PiCli {
  let dir = startDir;
  while (dir !== path.dirname(dir)) {
    const candidate = path.join(dir, 'node_modules', '@earendil-works', 'pi-coding-agent', 'dist', 'cli.js');
    if (existsSync(candidate)) return { bin: process.execPath, args: [candidate] };
    dir = path.dirname(dir);
  }
  return { bin: 'pi', args: [] };
}