# Local River

Markdown-first local AI agent workspace with a standalone GUI, local Bridge, and optional Obsidian companion plugin.

Local River is now GUI-first. The primary path is a standalone bilingual River GUI connected to a local or trusted-LAN Bridge, with all durable work written back to normal Markdown folders such as `River/Threads`, `River/Actions`, `River/Channels`, `River/AgentSessions`, and `River/Patterns`. The Obsidian plugin can still be used as an optional companion, but Obsidian is no longer required for the core workflow.

## Features

- Standalone task-centered River GUI
- Chinese and English UI
- Desktop shell can start and stop a managed local Bridge
- Markdown-first task threads under `River/Threads`
- Channel-aware task threads with `river.channel` frontmatter
- Unified thread timeline for River turns, Agent output, corrections, decisions, actions, and pattern candidates
- Provider settings for OpenAI-compatible, Anthropic, and Gemini profiles
- Per-task Provider selection
- Ask River workflow with current task thread context
- Local context preview before Ask River
- Vault keyword retrieval before model calls
- River responses appended back to `## River 回合` / `## River Turns`
- Global open action index at `River/Actions/open.md`
- Provider API keys held by the Bridge or desktop main-process boundary, not River Markdown or browser local storage

## Current Scope

Supported:

- Create task-thread Markdown files
- Ask River from the workspace
- Preview current task context, River knowledge files, and keyword sources without calling a model
- Retrieve relevant Vault Markdown snippets with keyword search
- Append River turns to the current task thread
- Sync open checkbox actions into `River/Actions/open.md`
- Configure OpenAI-compatible Base URL, API key, and default model
- Manage Bridge Provider profiles from the standalone GUI settings panel
- Test Provider connectivity from the GUI without exposing keys in the renderer state
- Record decisions, actions, and status changes directly from the GUI into the thread timeline
- Preview River task threads in the standalone Ink TUI
- Run a standalone Electron dev shell for the bilingual GUI
- Read Agent session Markdown under `River/AgentSessions`
- Register local Agent sessions in the bridge and queue reviewer corrections against a session id
- Launch Codex / Claude Code / generic CLI sessions through the bridge and inject reviewer corrections into their stdin
- Start employee-local Codex / Claude Code / generic CLI sessions through the `river-agent` shim, stream their output/status to the bridge, and poll queued reviewer corrections back into the local process
- Persist bridge-managed and shim-reported Agent output and reviewer corrections into the linked task thread timeline when `RIVER_VAULT_PATH` is configured
- Read `River/Channels/*.md`, group standalone GUI/TUI threads by channel, and enforce sensitive-channel launch policy in the bridge
- Refresh bridge state through SSE events with polling fallback
- Extract first-pass pattern candidates from explicit timeline and `Pattern Candidates` Markdown entries
- Approve patterns through the bridge and write them to `River/Patterns/approved/*.md`
- Review and approve pattern candidates from the standalone GUI
- Inject approved patterns into Ask River context as a separate `<approved_patterns>` block
- Protect `/v1/*` bridge routes with optional `RIVER_BRIDGE_TOKEN`
- Start employee-local Codex / Claude Code / generic CLI sessions from the `river-agent` wrapper

Not yet supported:

- Streaming responses
- Embedding search
- Full channel membership / identity ACL enforcement beyond bridge channel policy
- TUI Provider calls and agent control
- Attaching to arbitrary Codex / Claude Code processes that were already started outside River

## Quick Start: Standalone GUI

Install dependencies and build once:

```powershell
cd "C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river"
npm install
npm run build
```

Start the Bridge. For persistent Provider settings, copy the example config first:

```powershell
Copy-Item ".\packages\bridge\bridge.config.example.json" ".\packages\bridge\bridge.config.json"
$env:RIVER_BRIDGE_CONFIG="C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river\packages\bridge\bridge.config.json"
$env:RIVER_VAULT_PATH="C:\Users\ELAINA\Documents\Obsidian Vault"
npm run bridge
```

In a second terminal, start the GUI:

```powershell
cd "C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river"
npm run gui
```

Open:

```text
http://127.0.0.1:5174/
```

For the desktop shell, you can skip the separate `npm run bridge` terminal. Start `npm run desktop:dev`, open Settings, and use `Managed Bridge` / `托管 Bridge` to start the local Bridge from the Electron main process. Provider settings saved from that desktop-managed Bridge are written to the desktop Bridge config file.

Use the settings button in the top bar to set:

- Bridge URL, normally `http://127.0.0.1:8787`
- optional Bridge token
- River folder / Vault path
- Provider profiles and default Provider
- OpenAI-compatible / Anthropic / Gemini API keys and models

Then click `Load vault` / `加载 Vault` and select any folder that contains or should contain a `River` directory. This can be an Obsidian Vault, but it does not have to be opened in Obsidian.

## Optional Obsidian Plugin

The Obsidian plugin remains available for users who want a native Obsidian workspace. It is not required for the GUI-first product path.

Build the plugin:

```powershell
npm install
npm run build
```

Copy these files into your Obsidian vault plugin folder:

```text
<vault>/.obsidian/plugins/local-river/
```

Required files:

```text
manifest.json
main.js
styles.css
```

Then enable `Local River` in Obsidian:

1. Open Obsidian settings.
2. Go to `Community plugins`.
3. Enable community plugins if needed.
4. Enable `Local River`.

## Optional Plugin Usage

Open the workspace from the ribbon icon or command palette:

```text
Open task workspace
```

### Create A Task Thread

1. Enter a task title.
2. Select a Provider.
3. Click `新建任务` / `New task`.

The plugin creates:

```text
River/Threads/<date>_<slug>.md
```

New task threads include `river.channel: default` in frontmatter. The Obsidian workspace also exposes a channel input that defaults to `default`. Use this field to group threads into public collaboration channels, for example:

```yaml
river:
  type: task-thread
  status: active
  channel: infra-debug
```

In Chinese mode, new task threads include:

```text
## 当前目标
## 背景
## 已知约束
## 固定上下文
## 排查记录
## 时间线
## River 回合
## 决策
## 行动项
## Pattern 候选
## 最终总结
```

### Ask River From Obsidian

Before asking River, configure a Provider:

1. Open `Settings -> Local River`.
2. In `Provider settings`, choose a Provider.
3. For OpenAI-compatible providers, set `Base URL`, `API key`, and default model.
4. Return to the Local River workspace.

Then:

1. Enter or keep the current task title.
2. Select the Provider for this request.
3. Type a prompt in the text area.
4. Optional: click `预览上下文` / `Preview context` to inspect local context without calling a Provider.
5. Click `询问 River` / `Ask River`.

The plugin will:

1. Resolve the current task thread by title under `River/Threads`.
2. Create the task thread if no matching thread exists.
3. Search Vault Markdown notes with keyword retrieval.
4. Send the current task thread and retrieved snippets to the selected Provider.
5. Append the model response to `## River 回合` or `## River Turns`.
6. Refresh `River/Actions/open.md`.

### Preview Context

`预览上下文` / `Preview context` builds a local-only preview in the workspace side panel. It shows:

- current task thread excerpt
- `RIVER.md`, `AGENTS.md`, `CLAUDE.md`, and related project context files
- `RIVER_MEMORY.md` facts
- `RIVER_DECISIONS.md` records
- `RIVER_SKILLS/*.md` skills
- keyword-retrieved Vault sources for the current prompt

This preview does not call a Provider or require an API key.

## Action Sync

Write open actions as Markdown checkboxes in task threads:

```md
- [ ] Configure OpenAI-compatible Provider
- [ ] Review River response and extract decisions
```

When task-thread files under `River/Threads` are created, modified, or deleted, Local River refreshes:

```text
River/Actions/open.md
```

Completed `- [x]` actions are excluded from the open action index.

## Privacy

Local River does not send your entire Vault automatically.

When you click `Ask River`, the plugin sends:

- the current task thread Markdown
- keyword-retrieved Vault snippets
- your live prompt

When you click `Preview context`, nothing is sent to a Provider.

Provider API keys are stored in the Bridge config or a desktop/main-process boundary, not in generated River Markdown. In the optional Obsidian plugin, keys remain in plugin data. Task threads only record provider id, model name, prompt, response, timeline records, and sanitized source links.

Default excluded paths include:

```text
Private
Diary
Finance
.obsidian
```

Review and adjust excluded paths before using the plugin on a sensitive Vault.

## Development

```powershell
npm install
npm test
npm run lint
npm run build
```

Generated `main.js` is ignored by Git. Build it locally before installing into Obsidian.

## Standalone TUI Preview

The TUI is a separate Ink app under `packages/tui`. It reads a local Vault directly and does not require Obsidian to be open.

Install TUI dependencies once:

```powershell
cd "C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river\packages\tui"
npm install
```

Run from the repository root:

```powershell
cd "C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river"
npm run tui -- --vault "C:\Users\ELAINA\Documents\Obsidian Vault" --query "provider routing"
```

The TUI shows task threads grouped by channel, the selected thread timeline/body, and a context preview built from River knowledge files and keyword sources. Use the prompt input to update retrieval. The current TUI does not call a Provider.

## Standalone GUI

The GUI is a separate React + Vite app under `packages/gui`. It is the primary Local River interface. It can run in a plain browser during development or inside the Electron desktop shell. The GUI reads and writes Markdown-first River folders and talks to the Bridge for Provider calls, Provider settings, Agent sessions, and cross-host updates.

Install GUI dependencies once:

```powershell
cd "C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river\packages\gui"
npm install
```

Run from the repository root:

```powershell
cd "C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river"
npm run gui
```

Open the local URL printed by Vite, normally:

```text
http://127.0.0.1:5174/
```

The GUI opens with preview data. Use the language toggle to switch between English and Chinese UI labels. Use the settings button to edit the local Bridge URL, optional Bridge token, Vault path, managed Bridge status, and Bridge Provider profiles. The Bridge URL defaults to `http://127.0.0.1:8787`. In the desktop shell, the settings panel exposes `Managed Bridge` / `托管 Bridge` controls that start or stop an embedded local Bridge from the Electron main process. In Chrome or a desktop shell with the File System Access API, click `Load vault` / `加载 Vault` and select the local Markdown folder. The selected folder can be an Obsidian Vault, but Obsidian does not need to be open. The GUI requests read/write access so River turns, timeline records, new task threads, and the global action index can be written back. It reads Markdown files, finds `River/Threads`, parses `River/Channels/*.md`, parses thread timeline events, builds the task list, extracts open actions, and generates the context preview from River knowledge files and keyword sources.

### GUI Provider Settings

Open the top-right settings panel and edit `Provider profiles` / `Provider 配置`.

Each Provider profile has:

- Provider ID
- display name
- type: `OpenAI-compatible`, `Anthropic`, or `Gemini`
- default model
- optional Base URL
- API key
- default Provider selector

Click `Test` / `测试` to send a minimal Provider test request through the Bridge. The API key is submitted to the Bridge, not stored in River Markdown. The GUI receives only masked Provider summaries such as `hasApiKey` and `apiKeyPreview`.

Click `Save providers` / `保存 Provider` to update the running Bridge. If the Bridge was started with `RIVER_BRIDGE_CONFIG`, the Bridge writes the Provider profiles back to that local config file. If no config path is set, Provider changes are kept only in the running Bridge process and will be lost on restart.

When the Bridge is started from the desktop shell's `Managed Bridge` controls, the desktop main process supplies a local Bridge config path automatically. Provider profiles saved from the GUI are persisted there without requiring a separate `RIVER_BRIDGE_CONFIG` terminal setup.

Per-task Provider selection still lives in each task thread frontmatter:

```yaml
river:
  provider: openai
  model: gpt-4.1
```

The task-level Provider/model controls in the thread header write those fields back to the selected thread when the folder is writable.

Use `Preview context` / `预览上下文` to refresh and pin the right-side Context panel for the current prompt without calling a Provider. When the local bridge is running and `Ask River` succeeds, the GUI rebuilds sources from the current prompt, sends the current task-thread Markdown, the live prompt, and keyword-retrieved sources to the bridge. The bridge builds the same River context messages used by the Obsidian plugin, calls the selected Provider, returns sanitized sources, and the GUI appends the answer to the current task thread's `## River Turns` / `## River 回合` section. After the thread writeback, the GUI refreshes `River/Actions/open.md` and then reloads the Vault index.

The right-side Agent sessions panel reads session notes from `River/AgentSessions/*.md` and also merges live bridge sessions returned by `/v1/bridge/status`. Use `Launch agent` / `启动 Agent` to start a Codex, Claude Code, or generic CLI process on the Bridge host. River stores the session id, process id, injection transport, and whether the session is currently injectable. Select `Auto` transport for normal use: River tries a PTY terminal first and falls back to stdio when PTY support is not available. Use `PTY` when you explicitly want a terminal-backed Codex / Claude Code session, and use `stdio` for simple command-line programs that read stdin directly. After launch, select the session and use `Send correction` / `发送纠偏` to inject reviewer guidance into that managed process.

This injection is real for processes launched by River. PTY is the reliable mode for interactive CLIs and TUIs such as Codex and Claude Code. If no compatible PTY package is installed, River still launches with stdio fallback, which is useful for non-TUI commands but may not fully control interactive terminal apps. River cannot reliably inject into arbitrary Codex / Claude terminals that were already started outside River, because it does not own their terminal or stdin handle. For employee-local terminal workflows, start agents with the `river-agent` shim (`npm --prefix packages/bridge run agent:codex` or `agent:claude`) so the session is registered automatically and reviewer corrections can be delivered back to that local process.

If the bridge is started with `RIVER_VAULT_PATH`, registered sessions and queued corrections are written back to `River/AgentSessions/<session-id>.md`. Agent output and reviewer corrections are also appended to the linked task thread's `## Timeline` / `## 时间线` section when the launch request uses a `threadId` path inside the Vault.

The standalone GUI groups the left-side thread list by `river.channel` and uses channel display names from `River/Channels/*.md`. It subscribes to `/v1/events` when available and keeps the older `/v1/bridge/status` polling fallback, so bridge-managed Agent sessions started from another machine or another local client appear without reloading the page, as long as the GUI can reach the Bridge URL.

The right-side `Patterns` / `Pattern` panel reads pattern candidates and approved patterns through the Bridge. It shows channels where pattern mining is blocked, lets a reviewer approve an explicit candidate, and writes approved notes to `River/Patterns/approved/*.md` through the Bridge. Plain browser GUI mode uses HTTP Bridge calls for this path. Desktop mode routes the same calls through the preload API and main process boundary.

For trusted LAN testing across hosts, start the bridge on the Agent host with a LAN bind and explicit browser origin:

```powershell
$env:RIVER_BRIDGE_HOST="0.0.0.0"
$env:RIVER_BRIDGE_ORIGINS="http://GUI_HOST_OR_IP:5174"
$env:RIVER_BRIDGE_TOKEN="choose-a-long-random-token"
npm run bridge
```

Then set the GUI Bridge URL to:

```text
http://BRIDGE_HOST_OR_IP:8787
```

Then set the same token in the GUI settings. Do not expose the bridge to the public internet without TLS and a real identity layer. Current cross-host mode is suitable for trusted LAN testing with a bearer token and channel policy, but not for company-wide internet-facing deployment.

The task pane `New task` button creates a real Markdown task thread under `River/Threads`. It uses the selected Provider and model, writes the same task-thread template as the Obsidian plugin, and then selects the newly created thread in the GUI. Changing the Provider button or editing the model field writes the current task's `provider`, `model`, and `updated` frontmatter back to Markdown when the selected thread has a writable file handle.

The GUI has these primary data paths:

- `packages/gui/src/App.tsx`: UI composition, task selection, prompt composer, panel interactions.
- `packages/gui/src/i18n.ts`: English and Chinese GUI copy.
- `packages/gui/src/browserVaultReader.ts`: browser directory picker and Markdown indexing for local Vault folders.
- `packages/gui/src/guiVaultAdapter.ts`: converts Vault notes, River threads, actions, and context preview into GUI state.
- `packages/gui/src/guiVaultStore.ts`: isolates Vault picking, reloading, and task-thread creation behind a store interface so Electron or Tauri can provide a main-process filesystem implementation later.
- `packages/gui/src/guiSettings.ts`: owns GUI settings normalization and storage, currently backed by browser local storage and designed to be replaceable by a desktop main-process store.
- `packages/gui/src/guiRiverClient.ts`: isolates bridge status, SSE event subscription, Ask River, Agent control, pattern APIs, timeline writes, and Provider settings behind a client interface so the current HTTP bridge can later be swapped for Electron/Tauri IPC.
- `packages/gui/src/desktopBootstrap.ts`: detects a desktop preload API and loads desktop renderer adapters before rendering the app.
- `packages/gui/src/threadPersistence.ts`: appends bridge answers and timeline records to task-thread Markdown and refreshes the global open action index through browser file handles.
- `packages/gui/src/taskCreation.ts`: creates task-thread Markdown files from the GUI using the shared River Markdown template.
- `packages/gui/src/guiPreviewModel.ts`: fallback preview state used before a Vault is loaded.
- `packages/gui/src/styles.css`: visual layout and responsive behavior.
- `packages/gui/src/main.tsx`: shared renderer entry for browser preview and the Electron desktop shell.

When the app runs in a plain browser, it uses the browser File System Access API. When it runs inside the desktop shell, it detects `window.localRiverDesktop` and uses the desktop preload API for settings, filesystem Vault access, and bridge calls.

## Standalone Desktop Dev Shell

`packages/desktop` is an Electron dev shell for the standalone GUI. It launches the same React renderer as `packages/gui`, but moves local Vault filesystem access, persistent GUI settings, Bridge calls, and managed local Bridge lifecycle behind a main-process IPC boundary.

Install desktop dependencies once:

```powershell
cd "C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river\packages\desktop"
npm install
```

Build the renderer, then start the desktop shell:

```powershell
cd "C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river"
npm run gui:build
npm run desktop:dev
```

Optional: point the desktop shell at a Vite dev server instead of the built GUI:

```powershell
$env:LOCAL_RIVER_GUI_URL="http://127.0.0.1:5174"
npm run desktop:dev
```

Optional: preconfigure the Vault path for the first launch:

```powershell
$env:LOCAL_RIVER_VAULT_PATH="C:\Users\ELAINA\Documents\Obsidian Vault"
npm run desktop:dev
```

The desktop shell can manage the local Bridge for normal single-machine use. Open Settings and click `Start Bridge` / `启动 Bridge`; the desktop main process starts an embedded Bridge on the configured Bridge URL, usually `http://127.0.0.1:8787`. Use `Stop Bridge` / `停止 Bridge` to shut down that embedded server. You can still connect to an external or trusted-LAN Bridge by entering its Bridge URL and token instead of starting the managed one.

- `packages/desktop/src/mainBoundary.ts`: settings, Vault, and River capabilities the main process must provide.
- `packages/desktop/src/nodeSettingsBoundary.ts`: Node filesystem implementation of the settings boundary, storing GUI settings such as Bridge URL and Vault path in a local JSON file.
- `packages/desktop/src/nodeVaultBoundary.ts`: Node filesystem implementation of the Vault boundary for loading, writing, and creating River Markdown directly from a local Vault path. It can use an explicit default Vault path or read `vaultPath` from desktop settings.
- `packages/desktop/src/nodeRiverBoundary.ts`: Node bridge client boundary for bridge status, Ask River, timeline writes, Agent control, and Provider settings.
- `packages/desktop/src/nodeManagedBridgeBoundary.ts`: starts and stops an embedded local Bridge from the Electron main process and exposes managed Bridge status to the renderer.
- `packages/desktop/src/nodeDesktopBoundary.ts`: wires settings, Vault, and bridge boundaries together.
- `packages/desktop/src/preloadContract.ts`: preload API shape exposed to the GUI renderer.
- `packages/desktop/src/rendererAdapters.ts`: adapters that map the preload API to the GUI's `GuiSettings`, `GuiVaultStore`, and `GuiRiverClient` interfaces, including an async settings hydration helper for renderer startup.
- `packages/desktop/src/electronMain.ts`: Electron main-process entry.
- `packages/desktop/src/electronPreload.ts`: exposes the narrow desktop API to the renderer.
- `packages/desktop/src/electronIpcHandlers.ts`: registers IPC handlers that call the desktop main boundary.
- The desktop river boundary forwards Provider management, Provider tests, Pattern management, Agent correction requests, Agent launch requests, and timeline writes to the local bridge, keeping the renderer behind the preload API.

Validate the desktop shell:

```powershell
npm run desktop:test
npm run desktop:lint
npm run desktop:build
```

## Provider HTTP Adapters

Provider classes now accept an injectable HTTP client. The Obsidian plugin still uses `requestUrl` by default, while desktop or Node-based GUI code can use `createFetchHttpClient`.

```ts
import { buildProvider } from "./src/providers/providerRegistry";
import { createFetchHttpClient } from "./src/core";

const provider = buildProvider(profile, {
  httpClient: createFetchHttpClient(fetch)
});
```

Do not send remote API keys directly from the plain browser GUI. Use a desktop main process, local bridge, or another trusted Node-side boundary to hold keys and call Providers.

## Local Bridge Preview

The local bridge is a Node service under `packages/bridge`. It binds to `127.0.0.1` by default and exposes a small Provider endpoint for the GUI. This keeps remote API keys out of the browser renderer.

Install bridge dependencies once:

```powershell
cd "C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river\packages\bridge"
npm install
```

Optional PTY support for real terminal-backed Codex / Claude Code sessions:

```powershell
cd "C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river\packages\bridge"
npm install node-pty --save
```

`node-pty` is loaded dynamically. If it is not installed or cannot load on the current Node version, `transport: "auto"` falls back to stdio and the launch response reports `managed.transport: "stdio"`. Your current Node runtime is allowed to run the bridge without PTY; install a compatible PTY package when you need terminal-grade injection for interactive agents.

On Windows, `node-pty` may print an `AttachConsole failed` message while closing a ConPTY session in some host terminals. That is emitted by the PTY package's process-list helper during teardown. It does not affect launch or correction delivery; if it becomes noisy in long-running use, prefer Node LTS plus the latest `node-pty` build.

Start the bridge from the repository root:

```powershell
cd "C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river"
npm run bridge
```

This starts the bridge and lets `GET http://127.0.0.1:8787/health` respond even before Providers are configured. `Ask River` requires a Provider profile.

Recommended local Provider configuration:

```powershell
cd "C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river"

Copy-Item ".\packages\bridge\bridge.config.example.json" ".\packages\bridge\bridge.config.json"
notepad ".\packages\bridge\bridge.config.json"

$env:RIVER_BRIDGE_CONFIG="C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river\packages\bridge\bridge.config.json"
$env:RIVER_VAULT_PATH="C:\Users\ELAINA\Documents\Obsidian Vault"
npm run bridge
```

`packages/bridge/bridge.config.json` is ignored by Git. Keep real API keys there or in another local path, not in committed files.
`RIVER_VAULT_PATH` is optional, but recommended when using Agent sessions because it lets the bridge persist session and correction records into your Markdown Vault.
Set `RIVER_BRIDGE_TOKEN` when the bridge is reachable from another host. When configured, every `/v1/*` route requires `Authorization: Bearer <token>`; `/health` stays open for local health checks. The browser GUI uses an EventSource query token for `/v1/events` because browser EventSource cannot set custom headers.

Useful bridge endpoints:

- `GET http://127.0.0.1:8787/health`
- `GET http://127.0.0.1:8787/v1/bridge/status`
- `GET http://127.0.0.1:8787/v1/providers`
- `POST http://127.0.0.1:8787/v1/providers`
- `POST http://127.0.0.1:8787/v1/providers/test`
- `GET http://127.0.0.1:8787/v1/events`
- `GET http://127.0.0.1:8787/v1/channels`
- `POST http://127.0.0.1:8787/v1/threads/timeline`
- `POST http://127.0.0.1:8787/v1/river/ask`
- `GET http://127.0.0.1:8787/v1/agent-sessions`
- `POST http://127.0.0.1:8787/v1/agent-sessions`
- `POST http://127.0.0.1:8787/v1/agent-sessions/launch`
- `POST http://127.0.0.1:8787/v1/agent-sessions/<session-id>/corrections`
- `GET http://127.0.0.1:8787/v1/agent-sessions/<session-id>/corrections?status=queued`
- `POST http://127.0.0.1:8787/v1/agent-sessions/<session-id>/corrections/<correction-id>/status`
- `POST http://127.0.0.1:8787/v1/agent-sessions/<session-id>/output`
- `POST http://127.0.0.1:8787/v1/agent-sessions/<session-id>/status`
- `GET http://127.0.0.1:8787/v1/patterns/candidates`
- `GET http://127.0.0.1:8787/v1/patterns/approved`
- `POST http://127.0.0.1:8787/v1/patterns/approved`

The GUI checks `http://127.0.0.1:8787/v1/bridge/status`, shows bridge online/offline state, exposes Provider/Model controls from the bridge's public Provider summaries, and merges bridge Agent sessions into the right panel. It never receives Provider API keys from status responses. The settings panel uses `/v1/providers` to manage Provider profiles through the Bridge, and `/v1/providers/test` to verify a Provider with a minimal model call. The GUI `Ask River` button calls `http://127.0.0.1:8787/v1/river/ask` with either legacy `messages` or Markdown-first `threadMarkdown`, `prompt`, and `sources`. The GUI timeline record form writes decisions, actions, and status changes through the local file handle or `/v1/threads/timeline`. The GUI Agent correction form calls `/v1/agent-sessions/<session-id>/corrections`. The GUI Pattern panel calls `/v1/patterns/candidates`, `/v1/patterns/approved`, and `POST /v1/patterns/approved`. If the bridge is not running or the Provider is not configured, the GUI shows the bridge error in the status line.

## Channel Timeline And Pattern Candidates

Local River now uses task threads as public-channel work records. A thread belongs to a channel through frontmatter:

```yaml
river:
  channel: infra-debug
```

Thread activity is recorded in `## Timeline` / `## 时间线`. The timeline is the future source of truth for channel-style collaboration:

- user prompts and River responses
- Agent stdout/stderr/terminal output
- reviewer corrections
- decisions
- actions
- pattern candidates
- status changes

Channel metadata is stored in `River/Channels/*.md`. A sensitive channel blocks bridge Agent launch and pattern mining by default:

```yaml
---
type: river-channel
id: security
name: Security
visibility: sensitive
allowAgentLaunch: false
allowPatternMining: false
sensitive: true
---
```

The first pattern candidate miner is intentionally conservative. It extracts only explicit candidates from timeline events with `pattern-candidate` type or from the `## Pattern Candidates` / `## Pattern 候选` section. It does not invent patterns from arbitrary prose. Approved patterns are written to `River/Patterns/approved/*.md` and are injected into Ask River as reusable project experience, separate from keyword-retrieved sources.

Approve a candidate through the bridge:

```powershell
$pattern = @{
  title = "Prefer PTY for interactive agents"
  sourceThread = "River/Threads/2026-06-08_local-river.md"
  evidence = "Codex and Claude Code require a terminal-backed PTY for reliable input injection."
  approvedBy = "lead"
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8787/v1/patterns/approved" -ContentType "application/json" -Body $pattern
```

Minimal managed Codex launch example:

```powershell
$body = @{
  id = "session-codex-local"
  agentType = "codex"
  command = "codex"
  repo = "obsidian-local-river"
  branch = "codex/obsidian-local-river"
  worktree = "C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river"
  threadId = "River/Threads/2026-06-08_local-river.md"
  initialPrompt = "Continue the current River task thread."
  transport = "auto"
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8787/v1/agent-sessions/launch" -ContentType "application/json" -Body $body
```

`/v1/agent-sessions/launch` runs the Agent on the Bridge host. For employee-local terminal workflows, use the wrapper/shim instead. The shim starts the real Codex / Claude Code process in the employee's current terminal, registers the session with the Bridge, mirrors output/status to the GUI, polls queued corrections, and writes delivered corrections back to the local process stdin or PTY.

Codex shim example:

```powershell
cd "C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river"
npm --prefix packages/bridge run agent:codex -- --id "session-codex-local" --thread "River/Threads/2026-06-08_local-river.md" --worktree "C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river" --repo "obsidian-local-river" -- codex
```

Claude Code shim example:

```powershell
npm --prefix packages/bridge run agent:claude -- --id "session-claude-local" --thread "River/Threads/2026-06-08_local-river.md" --worktree "C:\Users\ELAINA\Documents\New project 4\.worktrees\obsidian-local-river" --repo "obsidian-local-river" -- claude
```

For interactive Codex / Claude Code, install compatible PTY support in `packages/bridge`; the wrapper defaults to `pty` for those agent types. Use `--transport auto` for best-effort fallback, or `--transport stdio` only for simple non-TUI commands that read ordinary stdin/stdout.

The session appears in the GUI right panel after registration. If `RIVER_VAULT_PATH` is configured, the session is also persisted to `River/AgentSessions/<session-id>.md`. Output, status, changed files, git diff, and test result are visible through the existing runtime snapshot panel.

Then inject a reviewer correction:

```powershell
$correction = @{
  message = "Pause and re-check the provider config before editing."
  reviewer = "lead"
  mode = "inject-next-turn"
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8787/v1/agent-sessions/session-codex-local/corrections" -ContentType "application/json" -Body $correction
```

Bridge environment variables:

- `RIVER_BRIDGE_CONFIG`: local JSON config file path.
- `RIVER_PROVIDERS_JSON`: JSON array of Provider profiles.
- `RIVER_DEFAULT_PROVIDER_ID`: default Provider id.
- `RIVER_BRIDGE_HOST`: defaults to `127.0.0.1`.
- `RIVER_BRIDGE_PORT`: defaults to `8787`.
- `RIVER_BRIDGE_ORIGINS`: comma-separated browser origins allowed to call the bridge. Defaults to `http://127.0.0.1:5174,http://localhost:5174`.
- `RIVER_BRIDGE_TOKEN`: optional bearer token for `/v1/*` routes. Required for cross-host testing.
- `RIVER_VAULT_PATH`: optional local Vault path used to persist `River/AgentSessions/*.md`.
- `RIVER_ROOT`: optional River root folder name. Defaults to `River`.

## Repository

Recommended repository name:

```text
local-river
```

Recommended GitHub description:

```text
Markdown-first local AI agent workspace with a bilingual GUI, local Bridge, and coding-agent shim for task threads, decisions, actions, and reviewer corrections.
```

Short description:

```text
Markdown-first local AI agent workspace with GUI, Bridge, and coding-agent shim.
```

Suggested GitHub topics:

```text
local-river
obsidian
obsidian-plugin
ai-agent
agent-workspace
coding-agent
markdown
local-first
knowledge-management
task-management
openai
claude-code
```
