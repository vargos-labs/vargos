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

/** A minimal AgentSession stand-in whose `prompt` writes the supplied assistant turn. */
function fakeSession(messages: Array<Record<string, unknown>>, prompt?: () => Promise<void>) {
  return {
    model: { provider: 'test', id: 'model-a' },
    prompt: prompt ?? (async () => {}),
    setThinkingLevel: () => {},
    subscribe: () => () => {},
    state: { messages },
    dispose: () => {},
  } as unknown as AgentSession;
}

class TestableRuntime extends AgentService {
  inject(key: string, session: AgentSession) {
    this.sessions.set(key, session);
    this.sessionMeta.set(key, Date.now());
  }
  testExtract(session: AgentSession, key?: string) {
    return this['extractFinalAssistant'](session, key);
  }
  testExecute(p: { sessionKey: string; task: string }) {
    return this['execute'](p);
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

const LEAKED = '<tool_call>\n<function=mcp-playwright-browser_status>\n</function>\n</tool_call>';

// ── Tests ──────────────────────────────────────────────────────────────────

describe('leaked tool-call XML', () => {
  let tmpDir: string;
  let originalEnv: string | undefined;

  beforeEach(() => {
    tmpDir = path.join(os.tmpdir(), `leaked-tool-call-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`);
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

  it('fails a run whose final text is only a tool call block', async () => {
    const runtime = await createRuntime(tmpDir);
    const session = fakeSession([
      { role: 'assistant', stopReason: 'stop', content: [{ type: 'text', text: LEAKED }] },
    ]);
    const { content, error } = runtime.testExtract(session, 'cron:govt-tender-watch');
    expect(error).toContain('mcp-playwright-browser_status');
    expect(content).toBe('');
  });

  it('execute throws so the caller reports a failed run instead of delivering XML', async () => {
    const runtime = await createRuntime(tmpDir);
    const session = fakeSession([], async () => {
      session.state.messages = [
        { role: 'assistant', stopReason: 'stop', content: [{ type: 'text', text: LEAKED }] },
      ];
    });
    runtime.inject('cron:govt-tender-watch', session);
    await expect(runtime.testExecute({ sessionKey: 'cron:govt-tender-watch', task: 'scan tenders' })).rejects.toThrow(/tool call as text/);
  });

  it('keeps a real report and strips the trailing XML', async () => {
    const runtime = await createRuntime(tmpDir);
    const session = fakeSession([
      { role: 'assistant', stopReason: 'stop', content: [{ type: 'text', text: `Two new tenders found.\n${LEAKED}` }] },
    ]);
    const { content, error } = runtime.testExtract(session);
    expect(content).toBe('Two new tenders found.');
    expect(error).toBeUndefined();
  });

  it('leaves ordinary text untouched', async () => {
    const runtime = await createRuntime(tmpDir);
    const session = fakeSession([
      { role: 'assistant', stopReason: 'stop', content: [{ type: 'text', text: 'Report: <function=foo> is not a tool call.' }] },
    ]);
    const { content, error } = runtime.testExtract(session);
    expect(content).toBe('Report: <function=foo> is not a tool call.');
    expect(error).toBeUndefined();
  });

  it('still surfaces an inference error over a leaked block', async () => {
    const runtime = await createRuntime(tmpDir);
    const session = fakeSession([
      { role: 'assistant', stopReason: 'error', errorMessage: 'missing api key', content: [{ type: 'text', text: LEAKED }] },
    ]);
    const { error } = runtime.testExtract(session);
    expect(error).toBe('missing api key');
  });
});
