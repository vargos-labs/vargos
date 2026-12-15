# Roadmap

Planned features for Vargos. For shipped features, see [FEATURES.md](../FEATURES.md).

## Fix queue

- [ ] **Parked: V2 voice connection failure (2026-11-20).** Managed speech backend on `127.0.0.1:8765` returns HTTP 200; browser voice connects through the daemon WebSocket on `:9004`, whose local handshake times out. Recheck voice after the daemon stall below is resolved. Do not start the standalone voice demo as a workaround.
- [ ] **Investigating: daemon stalls and WhatsApp stops replying (2026-11-20).** PID `1718598` remains in `D` state at `folio_wait_bit_common`; last journal activity is 19:44:28 AEDT during a Playwright click. `:9004` times out while the separate Next process on `:9003` returns HTTP 200. Data directory `~/.vargos` links to `/mnt/shared/choz-vault/DotVargos/vargos-110`, on hard-mounted NFS `192.168.88.101:/mnt/HDD16TB/Shared`. I/O pressure is elevated, with ample available RAM and local disk space. Candidate blocking paths include Pi SDK synchronous session persistence and Node recursive data-directory watching; the exact blocked syscall/stack is not accessible to the current user. Follow-up: main-thread wait also observed as `rpc_wait_bit_killable`, confirming an RPC wait consistent with the NFS data path. The NFS TCP connection is established; independent session-directory/file reads succeed. The latest WhatsApp session ends at assistant tool-call entry `2026-11-20T08:44:28.170Z`, with no result for the click. Node v24 recursive-watch internals invoke `statSync` on events and `readdirSync` during directory scans; Pi SDK `_persist` invokes `appendFileSync`. These are verified blocking paths, not a proven identification of the stuck call. Reading `/proc/1718598/stack` and `/proc/1718598/syscall` is denied; noninteractive sudo requires a password. Capture that evidence before deleting code or calling this a confirmed regression. No service restart or application-code deletion performed.

## Voice integration

Inbound and outbound voice support.

- Twilio phone channel adapter
- STT/TTS bridge (LocalAI or hosted)
- Transparent transcription of WhatsApp/Telegram voice notes
- Optional caller-only listening: explicit per-call speaker enrollment, speaker verification before transcription and interruption, and overlap/latency testing. Reuse the speech backend's diarization where applicable; do not assume the first detected speaker is the caller.
- Optional voice replies
- `phone_call(to, instructions, persona?)` tool — initiates Twilio call, spawns a subagent session for autonomous voice conversation, returns transcript
- Hospitality / concierge persona pack for caller-ID-driven sessions

## More channels

- **Slack** — Bolt SDK or Socket Mode + xoxb tokens. Single biggest gap.
- Discord, Signal, Matrix, Teams (lower priority)

## Web UI / Observability

The observability **console shipped** as the [`edge/web`](../edge/web/) service — it comes
up with the daemon (`vargos start` / `npx` / systemd), spawning the Next UI on `:9003` and
running its live-update WebSocket in-process on `:9004`. Dashboard, session/transcript
viewer, channels, cron, models, MCP, agents, memory, plus write actions (restart,
`cron.run`, `agent.execute`, `memory.reindex`). Source in [`web/`](../web/); see
[`web/README.md`](../web/README.md).

Still open:
- **Auth** — bearer-token gate like the MCP bridge (today it's localhost-only, unauthenticated).
- **Streaming deltas** — the console refetches on `fs_change`; per-run token/tool-call streaming would be tighter.
- **Cron editing** — `cron.add` / `cron.update` forms (the RPC allow-list already permits them).

## Session cost tracking

Token usage + cost per session / channel / cron task. Daily/weekly aggregation, budget alerts via channel notification.

## Media enhancements

- Image description fallback for non-vision models
- Image size limits + compression
- Document extraction parity for WhatsApp (currently Telegram-only)

## Agent enhancements

- Model switching mid-session
- Compaction config exposure
- Per-model/per-session thinking budget
- Session export/import

## Tighter loops

- File-watcher-driven persona reload (currently re-read on session creation; would benefit from cache invalidation on write)
- `bus.notify` for opt-in pub/sub patterns beyond the current `agent.on*` events

## See also

- [FEATURES.md](../FEATURES.md) — what's shipped
