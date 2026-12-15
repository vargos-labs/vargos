/**
 * JSON-RPC 2.0 over TCP client — one request per connection, newline-delimited,
 * matching `core/rpc-server.ts`. Used by the CLI (surface 1) and the web console
 * (`edge/web`) to talk to a running daemon.
 */

import { createConnection } from 'node:net';

export class RpcClient {
  constructor(private readonly host: string, private readonly port: number) {}

  /**
   * One request/response over a fresh connection. Rejects on connect failure,
   * daemon-closes-mid-call, or response timeout. `responseTimeoutMs` backstops a
   * hung bus call; the daemon destroys idle sockets at ~35 min, so stay under it.
   *
   * Timeout mechanics: plain JS timers, not `socket.setTimeout` — Node's socket
   * timer keeps the *previous* callback alive when re-armed with a shorter one,
   * which fired a stale "connect timeout" mid-call. The timer is always cleared
   * once settled so a 30-min response timer never keeps the event loop alive.
   */
  call<T = unknown>(method: string, params?: unknown, connectTimeoutMs = 2000, responseTimeoutMs = 30 * 60 * 1000): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const socket = createConnection({ host: this.host, port: this.port });
      let buffer = '';
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | undefined;

      const fail = (err: Error) => {
        if (!settled) { settled = true; clearTimeout(timer); socket.destroy(); reject(err); }
      };
      const armTimer = (ms: number, cb: () => void) => { clearTimeout(timer); timer = setTimeout(cb, ms); };

      armTimer(connectTimeoutMs, () => fail(new Error('daemon connect timeout')));
      socket.on('connect', () => {
        // Long calls (agent) are allowed, but never forever: a response timeout
        // turns a hung bus call into a clean error instead of an unsettled await.
        armTimer(responseTimeoutMs, () => fail(new Error('daemon response timeout')));
        socket.write(JSON.stringify({ jsonrpc: '2.0', method, params, id: 1 }) + '\n');
      });
      socket.on('error', (err) => fail(err));
      // Daemon restart (or mid-call destroy) closes the socket before any reply.
      // Without this, the promise never settled, the event loop drained, and Node
      // exited the top-level await with code 13 "unsettled top-level await"
      // (cli.ts:349) — the pipeline exit-13 class.
      socket.on('close', () => fail(new Error('daemon closed the connection before replying — restarted or killed mid-call?')));
      socket.on('end', () => { if (!settled) fail(new Error('daemon closed the connection before replying')); });
      socket.on('data', (chunk) => {
        buffer += chunk.toString();
        const nl = buffer.indexOf('\n');
        if (nl === -1) return;
        settled = true;
        clearTimeout(timer);
        socket.end();
        try {
          const res = JSON.parse(buffer.slice(0, nl)) as { result?: T; error?: { message?: string } };
          if (res.error) reject(new Error(res.error.message ?? 'rpc error'));
          else resolve(res.result as T);
        } catch (err) {
          reject(err instanceof Error ? err : new Error(String(err)));
        }
      });
    });
  }

  /** Is a daemon answering on the port? */
  async isUp(): Promise<boolean> {
    try {
      await this.call('bus.has', { method: 'bus.list' }, 1000);
      return true;
    } catch {
      return false;
    }
  }
}
