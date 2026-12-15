/**
 * A `length` stop with no text means the model burned the whole output budget on reasoning and
 * never wrote a report. WhatsApp Dec 15 hit this seven turns running: every reply was an empty
 * string, so the chat saw a ✓ reaction and silence. These runs must either recover the report the
 * turn did produce, or fail loudly — never silently complete with nothing to show.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, rmSync } from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { AgentService } from '../index.js';
import { AppConfigSchema } from '../../config/index.js';
import type { Bus } from '../../../core/types.js';
import { resetDataPaths } from '../../../lib/paths.js';
import type { AgentSession } from '@earendil-works/pi-coding-agent';

// ── Fakes ──────────────────────────────────────────────────────────────────

function fakeSession(messages: Array<Record<string, unknown>>) {
  return {
    model: { provider: 'test', id: 'model-a' },
    prompt: async () => {},
    setThinkingLevel: () => {},
    subscribe: () => () => {},
    state: { messages },
    dispose: () => {},
  } as unknown as AgentSession;
}

class TestableRuntime extends AgentService {
  testExtract(session: AgentSession, key?: string) {
    return this['extractFinalAssistant'](session, key);
  }
}

async function createRuntime(dataDir: string): Promise<TestableRuntime> {
  const config = AppConfigSchema.parse({
    providers: { test: { baseUrl: 'http://localhost:1234', apiKey: 'test-key', api: 'openai-completions', models: [{ id: 'model-a', name: 'Model A' }] } },
    agent: { model: 'test:model-a' },
  });

  process.env.VARGOS_DATA_DIR = dataDir;
  resetDataPaths();

  const bus = {
    call: async (event: string) => (event === 'config.get' ? config : {}),
    register: () => () => {},
    on: () => () => {},
    emit: () => {},
    has: () => false,
    list: () => [],
  } as unknown as Bus;

  const runtime = new TestableRuntime();
  await runtime.init(bus);
  return runtime;
}

const THINKING_ONLY = { role: 'assistant', stopReason: 'length', content: [{ type: 'thinking', thinking: 'hmm, let me check the feed…' }] };
const USER = { role: 'user', content: [{ type: 'text', text: 'Draft 1' }] };
const REPORT = { role: 'assistant', stopReason: 'stop', content: [{ type: 'text', text: "Here's the draft: …" }] };
const ASSISTANT_STOP = { role: 'assistant', stopReason: 'stop', content: [{ type: 'thinking', thinking: 'x' }, { type: 'text', text: 'Full answer.' }] };

// ── Tests ──────────────────────────────────────────────────────────────────

describe('length-stop runs with no text', () => {
  let tmpDir: string;
  let originalEnv: string | undefined;

  beforeEach(() => {
    tmpDir = path.join(os.tmpdir(), `length-stop-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    mkdirSync(path.join(tmpDir, 'workspace'), { recursive: true });
    mkdirSync(path.join(tmpDir, 'agent'), { recursive: true });
    originalEnv = process.env.VARGOS_DATA_DIR;
  });

  afterEach(() => {
    if (originalEnv === undefined) delete process.env.VARGOS_DATA_DIR;
    else process.env.VARGOS_DATA_DIR = originalEnv;
    resetDataPaths();
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it('fails a truncated run that produced no text at all', async () => {
    const runtime = await createRuntime(tmpDir);
    const session = fakeSession([USER, THINKING_ONLY]);
    const { content, error } = runtime.testExtract(session, 'whatsapp-vadi-indo:210994982838335');
    expect(content).toBe('');
    expect(error).toContain('token cap');
  });

  it('recovers the report the same turn did produce', async () => {
    const runtime = await createRuntime(tmpDir);
    const session = fakeSession([USER, REPORT, THINKING_ONLY]);
    const { content, error } = runtime.testExtract(session);
    expect(content).toBe("Here's the draft: …");
    expect(error).toBeUndefined();
  });

  it('does not reach back into a previous turn for an answer', async () => {
    const runtime = await createRuntime(tmpDir);
    // The older assistant message answers the *previous* prompt, so it is not this run's report.
    const session = fakeSession([ASSISTANT_STOP, USER, THINKING_ONLY]);
    const { error } = runtime.testExtract(session);
    expect(error).toContain('token cap');
  });

  it('keeps a partial answer when the length stop did keep text', async () => {
    const runtime = await createRuntime(tmpDir);
    const session = fakeSession([
      USER,
      { role: 'assistant', stopReason: 'length', content: [{ type: 'text', text: 'Partial answer before the cap.' }] },
    ]);
    const { content, error } = runtime.testExtract(session);
    expect(content).toBe('Partial answer before the cap.');
    expect(error).toBeUndefined();
  });

  it('leaves a normal completed run untouched', async () => {
    const runtime = await createRuntime(tmpDir);
    const session = fakeSession([USER, ASSISTANT_STOP]);
    const { content, error } = runtime.testExtract(session);
    expect(content).toBe('Full answer.');
    expect(error).toBeUndefined();
  });

  it('still surfaces an inference error over a truncated run', async () => {
    const runtime = await createRuntime(tmpDir);
    const session = fakeSession([
      USER,
      REPORT,
      { role: 'assistant', stopReason: 'error', errorMessage: 'missing api key', content: [{ type: 'thinking' }] },
    ]);
    const { error } = runtime.testExtract(session);
    expect(error).toBe('missing api key');
  });
});