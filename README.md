# Obsidian Local River

Markdown-first local AI agent workspace for Obsidian.

Obsidian Local River is an Obsidian plugin for task-centered AI work. It keeps AI collaboration grounded in concrete task threads and writes the useful parts back to Markdown: investigation notes, River turns, decisions, actions, and reusable pattern candidates.

## Features

- Task-centered River workspace inside Obsidian
- Chinese and English UI
- Markdown-first task threads under `River/Threads`
- Provider settings for OpenAI-compatible, Anthropic, and Gemini profiles
- Per-task Provider selection
- Ask River workflow with current task thread context
- Local context preview before Ask River
- Vault keyword retrieval before model calls
- River responses appended back to `## River 回合` / `## River Turns`
- Global open action index at `River/Actions/open.md`
- API keys stored in Obsidian plugin data, not in River Markdown

## Current Scope

Supported:

- Create task-thread Markdown files
- Ask River from the workspace
- Preview current task context, River knowledge files, and keyword sources without calling a model
- Retrieve relevant Vault Markdown snippets with keyword search
- Append River turns to the current task thread
- Sync open checkbox actions into `River/Actions/open.md`
- Configure OpenAI-compatible Base URL, API key, and default model
- Preview River task threads in the standalone Ink TUI

Not yet supported:

- Streaming responses
- Embedding search
- Manual Sync Actions button flow
- Decision / pattern approval UI
- Visual task list selection
- TUI Provider calls and agent control

## Installation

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

## Usage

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

In Chinese mode, new task threads include:

```text
## 当前目标
## 背景
## 已知约束
## 固定上下文
## 排查记录
## River 回合
## 决策
## 行动项
## Pattern 候选
## 最终总结
```

### Ask River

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

Provider API keys are stored in Obsidian plugin data and are not written to generated River Markdown. Task threads only record provider id, model name, prompt, response, and sanitized source links.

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

The TUI shows task threads, the selected thread body, and a context preview built from River knowledge files and keyword sources. Use the prompt input to update retrieval. The current TUI does not call a Provider.

## Repository

Suggested repository name:

```text
obsidian-local-river
```

Suggested GitHub topics:

```text
obsidian
obsidian-plugin
ai-agent
markdown
local-first
knowledge-management
task-management
openai
```
