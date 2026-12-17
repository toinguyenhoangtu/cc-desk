# CC Desk

**A local web cockpit for [Claude Code](https://docs.anthropic.com/en/docs/claude-code)**: browse and resume sessions, approve tool permissions from your phone, run multi-step agent pipelines, and measure agents with evals. Built with the Python standard library only. Nothing to install, nothing to build.

> 🇻🇳 Vietnamese version: [README.vi.md](README.vi.md)

## Why

Claude Code is a terminal tool. I wanted to keep agents working while I was away from the laptop. That meant approving permissions from a phone, getting notified when a long build or a sub-agent finishes, and seeing where tokens actually go. CC Desk wraps the official `claude` CLI and adds the missing pieces. It doesn't replace the CLI.

## Features

**Session UI**
- Lists every Claude Code session from `~/.claude/projects`, with full-text search. Click one to resume it (`--resume`).
- Streams tokens, tool calls (✓/✗) and thinking blocks live. Includes `/` command and `@` file autocomplete.
- File viewer for Markdown with Mermaid, HTML/SVG (sandboxed), spreadsheets, PDFs, images and code. It reloads automatically when Claude edits the file.
- Shows the remaining 5-hour and weekly plan quota, read from `rate_limit_event`.

**Permissions, from anywhere**
- Uses `--permission-prompt-tool stdio`. Each `can_use_tool` request appears as a card showing the exact command or diff, with Allow, Always allow and Deny buttons.
- An installable PWA with Web Push (VAPID and RFC 8291 encryption, implemented in stdlib plus `cryptography`). You can approve from your phone.
- Remote access is PIN-protected. The server binds to `127.0.0.1` and should be exposed only behind an auth proxy such as Cloudflare Access.

**Agent orchestration (MCP server)**
CC Desk is itself an MCP server (`ccdesk`), so a Claude session can drive other agents:
- `worker_start / worker_wait / worker_reply / worker_finish`: a lead Claude session delegates coding to a cheaper worker agent (Kiro CLI). It reviews the diff, sends fixes back, and can isolate parallel workers in git worktrees.
- `watch_start / watch_list / watch_stop`: background watchers for CI builds, deploys or long agent runs. On completion they push a notification and wake the waiting session, so the agent stops polling and burning tokens.
- `pipeline_start / pipeline_decide`: declarative multi-step pipelines in JSON, for example plan → human gate → code → independent review → human gate → commit/MR. They support retry loops, conditional steps and approval gates.
- `trace / usage_report`: per-step token and latency breakdown of a session, plus tips on where context is being wasted.

**Guardrails**
- A policy layer (`sandbox.py`) checks worker commands before approval. It blocks network calls to non-allowlisted hosts and shell writes outside the assigned directory. The file viewer refuses to serve secrets (`.env`, `*.pem`, keys, `~/.ssh`).
- Pipelines draft MR descriptions and review requests, but never send them. A human always does that.

**Evals**
- `evals.py` runs the worker agent on 10 fixed coding cases, such as an off-by-one bug, money rounding, timezone handling, a thread-safe counter and scope discipline. It grades each case automatically, then compares runs on pass rate, tokens and turns. Use it to check whether a prompt, model or skill change actually helped.

**Extras**
- Text-to-speech, speech-to-text and AI-generated slide videos through pluggable providers: Gemini, any OpenAI-compatible endpoint, or ElevenLabs.
- Optional local meeting recorder and transcriber built on whisper.cpp.

## Quick start

```bash
git clone https://github.com/devnpdat/cc-desk && cd cc-desk
python3 app.py   # opens http://myclaudecode.localhost:8765
```

Run it from a terminal where `claude` already works. CC Desk calls the same CLI, so it uses your existing login. Change the port with `CCDESK_PORT=9000`. Optional AI providers are configured with the ⚙ button. See [docs/CONFIG.md](docs/CONFIG.md).

## New web UI (React)
The new UI lives in `web/` (React 19, TypeScript, Vite, Tailwind with shadcn-style components, paymenthub design tokens). It is built once into `web/dist`, which `app.py` serves at `/`. The build output is not committed.

Requirements: Node 20+ and npm.
```bash
cd web
npm install
npm run build      # tsc + vite build → web/dist
cd .. && python3 app.py
```
- Without a build, `/` falls back to the legacy UI, so `python3 app.py` works as before.
- `/legacy` always serves the legacy UI (`index.html`), which still has the features the new UI does not cover yet (podcast/TTS, meetings, workers, accounts…).
- `npm run dev` rebuilds `web/dist` on every change (reload the browser page to see it).
- Checks: `npm run typecheck`, `npm run lint`, `npm test` (vitest), and `npm run e2e` (real run through the browser, see below).

### Run with 9router
Point the `claude` CLI at 9router before starting CC Desk. `app.py` passes these variables to every `claude` run:
```bash
export ANTHROPIC_BASE_URL=http://localhost:20128
export ANTHROPIC_AUTH_TOKEN=<your 9router key>
export ANTHROPIC_MODEL=kr/claude-sonnet-5.5   # optional default model
python3 app.py
```
A launcher script that sets these from your config (such as `ccdesk`) works the same way. The header shows `9router ✓ <host>` when the router answers, or `⚠ Chưa nối 9router` when `ANTHROPIC_BASE_URL` is not set.

### Model selection
The model picker under the prompt box lists the models that 9router returns from `/v1/models` (via `GET /api/agent-models`), grouped as Kiro (`kr/`), Cursor (`cu/`) and others. The chosen id is sent as-is to `claude --model <id>`, so 9router receives exactly that model. "Mặc định" sends no model, so `ANTHROPIC_MODEL` applies. Without 9router the picker offers claude's own aliases (`sonnet`, `opus`, `haiku`). Mode and model are remembered per project folder.

### End-to-end check
```bash
CCDESK_PORT=8777 CCDESK_NO_WARMUP=1 python3 app.py --no-open &   # with the 9router variables above
cd web && E2E_URL=http://127.0.0.1:8777/ E2E_DIR=$(mktemp -d /tmp/ccdesk-e2e.XXXX) E2E_MODEL=kr/claude-haiku-4.5 npm run e2e
```
The script drives system Google Chrome with playwright-core: it starts a session in `E2E_DIR`, picks "Hỏi mọi quyền" and `E2E_MODEL`, asks claude to write `hello.md`, allows the permission card with `1`, checks the status line reports `Model: <E2E_MODEL>`, and opens the file from "File AI đã sửa". It prints `E2E: PASS` or `E2E: FAIL …` and saves `/tmp/ccdesk-e2e.png`. It makes one real claude run (a few router tokens) and adds one session to `~/.claude/projects`.

## Architecture

```
app.py        HTTP server, session history, claude subprocess (stream-json), MCP server
pipeline.py   pipeline engine (steps, gates, retries, run state on disk)
extras.py     today view, background watchers, quick tasks, weekly self-review
evals.py      eval runner + grader          tracing.py   token/latency tracing
sandbox.py    worker command policy         webpush.py   Web Push (VAPID)
providers.py  TTS/STT/LLM providers         index.html   legacy UI (no framework, at /legacy)
web/          new React UI (Vite + TypeScript + Tailwind/shadcn), built to web/dist
```

More detail: [ARCHITECTURE](docs/ARCHITECTURE.md) · [PIPELINES](docs/PIPELINES.md) · [CONFIG](docs/CONFIG.md). These docs are in Vietnamese.

## Tests

```bash
python3 -m unittest discover -s tests
```

Integration tests use stdlib `unittest` only, covering the app, pipelines, evals, sandbox, push, tracing and UI checks.

## Contributing

Contributions are welcome. Open an issue to discuss an idea or report a bug, or send a pull request. Please keep the "stdlib only" rule and run the tests before submitting.

## Status

This is a personal tool I use every day on macOS. Expect rough edges.

## License

[MIT](LICENSE) © Nguyen Phu Dat
