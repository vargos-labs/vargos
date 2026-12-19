import { describe, it, expect } from 'vitest';
import * as path from 'node:path';
import { piArgs } from '../chat.js';

const DATA_DIR = '/data/vargos';
const SESSION_DIR = path.join(DATA_DIR, 'sessions', 'cli');

describe('piArgs', () => {
  it('points pi at the daemon session dir by default', () => {
    expect(piArgs(DATA_DIR, [])).toEqual(['--session-dir', SESSION_DIR]);
  });

  it('appends caller args after the default session dir', () => {
    expect(piArgs(DATA_DIR, ['--model', 'anthropic/claude-opus-4-5', '--thinking', 'high'])).toEqual([
      '--session-dir', SESSION_DIR, '--model', 'anthropic/claude-opus-4-5', '--thinking', 'high',
    ]);
  });

  it('lets a caller-owned session dir win', () => {
    expect(piArgs(DATA_DIR, ['--session-dir', '/elsewhere'])).toEqual(['--session-dir', '/elsewhere']);
  });

  it('lets --session win too', () => {
    expect(piArgs(DATA_DIR, ['--session', 'abc123'])).toEqual(['--session', 'abc123']);
  });

  it('treats any --session-dir occurrence as caller-owned', () => {
    // The check is presence, not position, so a value that happens to equal the flag name
    // also counts as caller-owned. Pathological, and the simpler rule is the honest one.
    expect(piArgs(DATA_DIR, ['--name', '--session-dir'])).toEqual(['--name', '--session-dir']);
  });
});