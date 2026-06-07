# River TUI / Core / Bridge Roadmap

## Goal

Move Local River from an Obsidian-only plugin toward a TypeScript-first River system that can support a TUI, lightweight knowledge management, local Agent Bridge, Codex / Claude adapters, agent session recording, and reviewer intervention.

## Product Direction

River should become a task-thread coordination layer for programming agents. The long-term shape is not a single Obsidian plugin or a single TUI; it is a reusable River Core plus multiple clients.

```text
River Core
  -> Obsidian client
  -> Ink TUI client
  -> Local Bridge
  -> Codex / Claude / generic CLI adapters
  -> future Web / Slack control plane
```

## Knowledge Strategy

River should avoid heavy RAG as the default path. Knowledge should follow a lightweight, Hermes-inspired layering:

- Task threads keep full task history.
- Decisions are extracted and indexed separately.
- Actions are extracted and indexed separately.
- Project context files such as `RIVER.md`, `AGENTS.md`, and `CLAUDE.md` are loaded deliberately.
- `RIVER_MEMORY.md` stores compact long-lived facts.
- `RIVER_SKILLS/` stores reusable procedures and workflows.
- Keyword / FTS search is the default retrieval mechanism.
- Embeddings are optional later, not a base dependency.

## Architecture Phases

### Phase 1: River Core Boundary

Extract current reusable logic behind a core-facing module boundary while keeping the Obsidian plugin working.

Core owns:

- Task Thread schema
- Action schema
- Decision schema
- Agent Session schema
- Markdown helpers
- Action sync helpers
- Provider interfaces and provider implementations
- Keyword search
- `runRiver`
- Lightweight knowledge model types

Obsidian owns:

- Obsidian Vault adapter
- Settings tab
- Workspace UI
- Notices
- Plugin lifecycle

### Phase 2: Lightweight Knowledge Layer

Add project context, memory, decisions, skills, and context preview primitives.

Initial files:

- `RIVER.md`
- `RIVER_MEMORY.md`
- `RIVER_DECISIONS.md`
- `RIVER_SKILLS/*.md`

Initial capabilities:

- read project context files
- summarize memory constraints
- list decision records
- list skill records
- preview Ask River context before sending

### Phase 3: River TUI MVP

Use TypeScript + Ink + React.

TUI layout:

- left: task thread list
- middle: current thread view
- right: agent sessions
- bottom: prompt input

Initial capabilities:

- create thread
- select thread
- show thread sections
- Ask River
- append River turn
- show retrieved context preview

### Phase 4: Local Bridge

Add a local CLI / daemon entry point.

Commands:

- `river status`
- `river ask`
- `river codex`
- `river claude`
- `river sessions`

Bridge records:

- user
- device
- repo
- branch
- worktree
- agent type
- session id
- session status

### Phase 5: Agent Adapters

Add adapters for:

- Codex
- Claude Code
- generic CLI agents

Capabilities are versioned by level:

- Level 1: record session metadata
- Level 2: capture prompt / response summaries
- Level 3: capture changed files / diff / tests
- Level 4: inject reviewer guidance into next turn
- Level 5: pause / stop / policy-gate agent actions

### Phase 6: Reviewer Intervention

Add correction records that can be attached to agent sessions.

Intervention modes:

- comment only
- inject next turn
- pause and request approval
- force stop

All interventions must be attributed, visible, and auditable.

## First Execution Slice

The first implementation slice is intentionally small:

1. Add River Core schema modules.
2. Add a core barrel export.
3. Add lightweight knowledge schema modules.
4. Re-export existing markdown, provider, search, and agent helpers through the core boundary.
5. Keep the Obsidian plugin runtime unchanged.
6. Add tests proving the core boundary exports reusable schemas and existing helpers.

This creates a stable foundation for the later TUI without forcing an immediate monorepo migration.
