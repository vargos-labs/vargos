/**
 * `vargos chat` — launch the pi coding-agent CLI against the Vargos data dir.
 * Seeds templates, then hands off to pi. MCP comes from Pi's built-in `builtin:mcp`
 * extension, which reads the same `agent/mcp.json`.
 *
 * Anything after `chat` is forwarded to pi verbatim, so pi's own flags work:
 *   vargos chat --model anthropic/claude-opus-4-5 --thinking high
 *   vargos chat -p "summarise the whatsapp session"
 *   vargos chat --no-skills --exclude-tools playwright
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { getDataPaths } from '../lib/paths.js';
import { createLogger } from '../lib/logger.js';
import { seedDataDir } from '../lib/templates.js';
import { reportProblems } from '../scripts/doctors/index.js';
import { resolvePiCli } from './pi-cli.js';

/**
 * Vargos owns the session directory so a `vargos chat` lands in the same sessions the daemon
 * writes to. A caller that names its own session wins — the default is a convenience, not a contract.
 */
export function piArgs(dataDir: string, userArgs: string[]): string[] {
  const ownsSessionDir = userArgs.some(a => a === '--session-dir' || a === '--session');
  if (ownsSessionDir) return userArgs;
  return ['--session-dir', path.join(dataDir, 'sessions', 'cli'), ...userArgs];
}

/** Runs pi and resolves with its exit code. */
export async function chat(userArgs: string[] = []): Promise<number> {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const paths = getDataPaths();
  await seedDataDir(createLogger('seed'));

  const dataDir = paths.dataDir;
  const agentDir = path.join(dataDir, 'agent');
  const pi = resolvePiCli(here);

  // pi treats an MCP server that fails to spawn as fatal, so name the missing
  // prerequisite here rather than letting the session die on a bare ENOENT.
  await reportProblems(createLogger('doctor'));

  return new Promise<number>((resolve) => {
    const child = spawn(pi.bin, [...pi.args, ...piArgs(dataDir, userArgs)], {
      stdio: 'inherit',
      env: { ...process.env, PI_CODING_AGENT_DIR: agentDir, VARGOS_DATA_DIR: dataDir },
    });
    // A failed spawn is the user's environment to fix, not a stack trace to read.
    child.on('error', err => {
      console.error(`  Failed to start pi: ${err.message}`);
      resolve(1);
    });
    child.on('exit', code => resolve(code ?? 0));
  });
}