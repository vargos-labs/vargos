/**
 * An empty response from a successful run must still reach the chat. Silence is
 * indistinguishable from "the reply never arrived", which is what made truncated
 * WhatsApp runs look like a broken channel instead of a failed run.
 */
import { describe, it, expect } from 'vitest';
import { InboundMessagePipeline } from '../../pipeline.js';
import type { ChannelAdapter } from '../../types.js';
import { AppConfigSchema } from '../../../config/index.js';
import type { Bus } from '../../../core/types.js';

interface SendCall { sessionKey: string; text: string }

function fakeAdapter(): ChannelAdapter {
  return { startTyping: () => {}, stopTyping: () => {} } as unknown as ChannelAdapter;
}

function createPipeline(onSend: (call: SendCall) => void) {
  const config = AppConfigSchema.parse({
    providers: { test: { baseUrl: 'http://localhost:1234', apiKey: 'k', api: 'openai-completions', models: [{ id: 'm', name: 'M' }] } },
    agent: { model: 'test:m' },
    channels: [{ id: 'whatsapp-vadi-indo', type: 'whatsapp', allowFrom: ['210994982838335'] }],
  });

  const bus = {
    call: async (method: string, params: { sessionKey: string; text: string }) => {
      if (method === 'channel.send') { onSend({ sessionKey: params.sessionKey, text: params.text }); return { sent: true }; }
      return {};
    },
    register: () => () => {},
    on: () => () => {},
    emit: () => {},
    has: () => false,
    list: () => [],
  } as unknown as Bus;

  const pipeline = new InboundMessagePipeline(bus, config);
  const sessions = (pipeline as unknown as {
    sessions: Map<string, { adapter: ChannelAdapter; completed?: boolean }>;
  }).sessions;

  return {
    pipeline,
    /** Seed an in-flight run for `sessionKey`, the way `process()` would have. */
    seed(sessionKey: string) { sessions.set(sessionKey, { adapter: fakeAdapter() }); return sessions; },
  };
}

const KEY = 'whatsapp-vadi-indo:210994982838335';

describe('onCompleted reply delivery', () => {
  it('notifies the chat when a successful run produced no text', async () => {
    const sent: SendCall[] = [];
    const { pipeline, seed } = createPipeline(call => sent.push(call));
    seed(KEY);

    pipeline.onCompleted({ sessionKey: KEY, success: true, response: '' });
    await new Promise(res => setTimeout(res, 0));

    expect(sent).toHaveLength(1);
    expect(sent[0].text).toMatch(/token cap|reply text/i);
  });

  it('sends a whitespace-only response as a notice too', async () => {
    const sent: SendCall[] = [];
    const { pipeline, seed } = createPipeline(call => sent.push(call));
    seed(KEY);

    pipeline.onCompleted({ sessionKey: KEY, success: true, response: '   ' });
    await new Promise(res => setTimeout(res, 0));

    expect(sent).toHaveLength(1);
    expect(sent[0].text).toMatch(/token cap|reply text/i);
  });

  it('still delivers a real response verbatim', async () => {
    const sent: SendCall[] = [];
    const { pipeline, seed } = createPipeline(call => sent.push(call));
    seed(KEY);

    pipeline.onCompleted({ sessionKey: KEY, success: true, response: "Here's the draft." });
    await new Promise(res => setTimeout(res, 0));

    expect(sent).toHaveLength(1);
    expect(sent[0].text).toBe("Here's the draft.");
  });

  it('still reports a failed run', async () => {
    const sent: SendCall[] = [];
    const { pipeline, seed } = createPipeline(call => sent.push(call));
    seed(KEY);

    pipeline.onCompleted({ sessionKey: KEY, success: false, error: 'connection reset' });
    await new Promise(res => setTimeout(res, 0));

    expect(sent).toHaveLength(1);
    expect(sent[0].text).toBe('Error: connection reset');
  });

  it('ignores a completion for a session that is not in flight', async () => {
    const sent: SendCall[] = [];
    const { pipeline } = createPipeline(call => sent.push(call));

    pipeline.onCompleted({ sessionKey: KEY, success: true, response: '' });
    await new Promise(res => setTimeout(res, 0));

    expect(sent).toHaveLength(0);
  });
});