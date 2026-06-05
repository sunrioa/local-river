# Obsidian Local River Design

## Summary

Obsidian Local River is an Obsidian plugin for task-centered AI work. It is not a general chat plugin. Its first version provides a River-style task workspace that helps create, investigate, decide, track actions, and close concrete tasks or projects while preserving the full working thread as Markdown.

The first version is local to Obsidian. It does not integrate with Slack, Feishu, DingTalk, or other collaboration platforms. The design keeps the River abstraction portable so those platforms can be added later.

## Goals

- Provide an Obsidian-native task workspace for concrete tasks and projects.
- Preserve each task as a durable Markdown thread.
- Extract decisions, action items, and reusable pattern candidates from task work.
- Support API-based model providers and per-task provider/model selection.
- Use Markdown as the long-term source of truth.
- Start with local keyword retrieval across the Vault, with optional embedding retrieval later.

## Non-Goals

- Build a generic chatbot sidebar.
- Build a full project management or Kanban system.
- Replace Obsidian's Markdown editing model.
- Require a database as the primary source of truth.
- Integrate with Slack, Feishu, DingTalk, GitHub, or production systems in the first version.
- Automatically promote every task conclusion into reusable knowledge without human review.

## Product Shape

The plugin exposes an Obsidian workspace view named River Task Workspace.

The workspace uses a three-panel layout:

- Left panel: task list and status filters.
- Center panel: current task thread.
- Right panel: context, decisions, actions, and pattern candidates.

The chosen layout is intentionally more like a task workbench than a small chat sidebar. The plugin should make the task thread the primary artifact, with River acting as a structured assistant inside that workflow.

## Vault Structure

The plugin stores durable content under a `River/` folder in the Vault:

```text
River/
  Threads/
  Decisions/
  Actions/
    open.md
    done.md
  Patterns/
  Settings/
    providers.md
    prompts.md
    templates.md
```

The folder names should be configurable later, but the first version can use these defaults.

## Markdown-First Data Model

Markdown files are the only durable source of truth.

The plugin may maintain a cache or index for speed, but all cache data must be rebuildable from Markdown files. The plugin must not require a database to preserve user data.

Each task thread is a Markdown file under `River/Threads/`. A task thread should include frontmatter for stable metadata and sections for human-readable work history.

Example task thread frontmatter:

```yaml
---
river:
  type: task-thread
  status: active
  provider: anthropic
  model: claude-example
  created: 2026-06-06
  updated: 2026-06-06
  tags:
    - river
---
```

Example task thread body:

```markdown
# Task Title

## Current Goal

## Background

## Known Constraints

## Pinned Context

## Investigation Log

## River Turns

## Decisions

## Actions

## Pattern Candidates

## Final Summary
```

## Model Providers

The first version uses API model providers. It should support multiple built-in provider types:

- OpenAI-compatible
- Anthropic
- Gemini

OpenAI-compatible should cover providers that expose compatible chat completion APIs through `baseUrl`, `apiKey`, and `model` settings.

Provider settings should support:

- Provider id
- Provider type
- Base URL where relevant
- API key
- Default model
- Optional display name

Tasks can override the global default provider/model. Each River response must record the provider and model used for that turn so future review can identify how an answer was produced.

Example River turn:

```markdown
### 2026-06-06 01:12

- Provider: anthropic
- Model: claude-example

River response content.
```

## Context Strategy

River should not send the full Vault directly to the model. It should assemble context in layers:

1. Current task thread.
2. Manually pinned notes.
3. Notes linked from the current task thread.
4. Top keyword retrieval results from the full Vault.
5. Optional embedding retrieval results when enabled.
6. Relevant `River/Patterns/` and `River/Decisions/` entries.

Priority order:

```text
Current task thread
> pinned notes
> linked notes
> full Vault keyword retrieval
> optional embedding retrieval
> patterns and decisions
```

Every River response should show which notes or snippets were used as sources.

## Retrieval

The first version should implement local keyword retrieval before semantic retrieval.

Keyword retrieval should support:

- File name matching.
- Frontmatter matching.
- Markdown body keyword matching.
- Tag matching.
- Wikilink matching.

Embedding retrieval is an optional enhancement. When enabled, embeddings are cache data, not source-of-truth data. The plugin must allow excluding folders such as private, diary, finance, or other sensitive paths from indexing.

## Actions

Actions are ordinary Markdown checkbox items in the task thread.

The task thread is the source record. `River/Actions/open.md` is a generated aggregation view for open actions across tasks.

Example action in a task thread:

```markdown
## Actions

- [ ] Research Obsidian plugin API
  - source: [[2026-06-06_local-obsidian-river]]
  - created: 2026-06-06
```

Sync rule:

- Extract open checkbox items from task threads.
- Write or update `River/Actions/open.md`.
- Keep source links back to the originating task thread.
- Move completed items out of the open aggregation during sync.
- Optionally write completed items to `River/Actions/done.md`.

`River/Actions/open.md` must not become a second source of truth.

## Decisions

Decisions are recorded inside task threads and can be extracted into `River/Decisions/`.

Example decision:

```markdown
### 2026-06-06 - Use Markdown-first storage

- Status: accepted
- Context: The plugin should preserve Obsidian-native readability and portability.
- Decision: Do not introduce a durable database as the source of truth.
- Consequences: Cache and indexes must be rebuildable from Markdown.
```

Decision extraction should preserve a source link to the task thread.

## Pattern Candidates

When closing a task, River should generate reusable pattern candidates but must not automatically promote them into `River/Patterns/`.

The flow is:

```text
Close task
-> generate final summary
-> generate pattern candidates
-> user reviews, edits, accepts, or rejects
-> accepted patterns are written to River/Patterns/*.md
```

Pattern candidate states:

- candidate
- accepted
- deprecated

Accepted pattern files should include:

- Applicable scenario.
- Trigger conditions.
- Recommended approach.
- Counterexamples.
- Source thread.
- Last verified date.

## Task Lifecycle

Task statuses:

- active
- waiting
- blocked
- closed

First-version workflow:

1. Create task thread.
2. Select provider/model for the task.
3. Add or pin context notes.
4. Ask River to investigate, summarize, decide, or extract actions.
5. River appends structured turns to the task thread.
6. River extracts actions and decisions into the right panel.
7. User syncs open actions to `River/Actions/open.md`.
8. User closes the task.
9. River generates final summary and pattern candidates.
10. User accepts selected patterns into `River/Patterns/`.

## Error Handling

Provider errors should be visible in the task thread without corrupting the thread.

The plugin should handle:

- Missing API key.
- Unknown provider id.
- Model request failure.
- Retrieval failure.
- Markdown parse failure.
- Action sync conflict.

For provider failures, the plugin should show a clear error in the UI and append a short failed-turn record to the task thread only when the user has attempted a River action.

For parse or sync conflicts, the plugin should avoid destructive rewrites. It should preserve the original Markdown and report what could not be synchronized.

## Privacy and Safety

The first version is local to Obsidian, but API model calls may send selected context to external providers.

The plugin should make context boundaries explicit:

- Show which notes are included before a model call when practical.
- Support excluded paths for retrieval and optional embedding indexing.
- Do not index hidden or excluded folders by default.
- Do not send the whole Vault to an API provider.
- Record the provider/model used for each River response.

## Testing Strategy

The first implementation should include focused tests for:

- Parsing task thread frontmatter and sections.
- Creating task thread files.
- Appending River turns without damaging existing Markdown.
- Extracting checkbox actions from task threads.
- Generating `River/Actions/open.md` as an aggregation view.
- Extracting decisions.
- Building keyword retrieval results from Vault files.
- Applying provider/model settings and task-level overrides.
- Handling provider errors without corrupting Markdown.

UI verification should cover:

- Workspace view renders with task list, thread, and side panel.
- Creating a task writes the expected Markdown.
- Selecting provider/model updates task metadata.
- Syncing actions updates `River/Actions/open.md`.
- Closing a task generates final summary and pattern candidates.

## Open Extension Points

The first version should keep these extension points explicit:

- Additional model providers.
- Optional embedding retrieval.
- Platform connectors for Slack, Feishu, or DingTalk.
- Tool connectors for repositories, issue trackers, and CI.
- Team-visible River thread export.

These extension points should not be implemented in the first version unless they are needed to validate the Obsidian task workspace.
