import { createServer, type Server } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { RpcClient } from '../rpc-client.js';

const TEST_PORT = 19098;
const HOST = '127.0.0.1';

let server: Server | null = null;
afterEach(() => {
  server?.close();
  server = null;
});

function startServer(onData: (socket: import('node:net').Socket, line: string) => void): Promise<void> {
  return new Promise((resolve) => {
    server = createServer({ allowHalfOpen: true }, (socket) => {
      let buffer = '';
      socket.on('data', (chunk) => {
        buffer += chunk.toString();
        const nl = buffer.indexOf('\n');
        if (nl !== -1) onData(socket, buffer.slice(0, nl));
      });
    });
    server.listen(TEST_PORT, HOST, () => resolve());
  });
}

describe('RpcClient', () => {
  it('resolves a normal request/response', async () => {
    await startServer((socket, line) => {
      const req = JSON.parse(line);
      socket.write(JSON.stringify({ jsonrpc: '2.0', result: { echoed: req.params }, id: req.id }) + '\n', () => socket.end());
    });
    const res = await new RpcClient(HOST, TEST_PORT).call<{ echoed: string }>('test.echo', { a: 1 });
    expect(res).toEqual({ echoed: { a: 1 } });
  });

  it('rejects (not hangs) when the daemon destroys the connection mid-call', async () => {
    // Daemon restart scenario: accept, read the request, destroy without replying.
    // Old behaviour: promise never settled → event loop drained → Node exited the
    // top-level await with code 13 "unsettled top-level await" at cli.ts:349.
    await startServer((socket) => { socket.destroy(); });
    await expect(new RpcClient(HOST, TEST_PORT).call('test.echo', {}))
      .rejects.toThrow(/closed the connection/i);
  });

  it('rejects with a response timeout on a silent server', async () => {
    // Hung bus call: connection stays open, no reply ever arrives.
    await startServer(() => { /* read, stay silent */ });
    await expect(new RpcClient(HOST, TEST_PORT).call('test.slow', {}, 1000, 300))
      .rejects.toThrow(/response timeout/i);
  });
});