# River Lightweight Knowledge Layer

## Goal

Phase 2 adds a lightweight, Markdown-first knowledge layer for River without introducing a heavy RAG dependency.

The layer is designed for both the current Obsidian plugin and the future TypeScript + Ink + React TUI. It gives River a predictable way to gather task context before an Ask River call.

## Knowledge Files

River recognizes these Markdown files first:

- `RIVER.md`
- `.river.md`
- `AGENTS.md`
- `CLAUDE.md`
- `RIVER_MEMORY.md`
- `RIVER_DECISIONS.md`
- `RIVER_SKILLS/*.md`

These files stay readable by humans and editable in Obsidian. They are deliberately small and explicit.

## Responsibilities

The core knowledge layer owns pure parsing and preview functions:

- discover project context files from searchable notes
- parse compact memory facts from `RIVER_MEMORY.md`
- parse decision records from `RIVER_DECISIONS.md`
- parse reusable procedures from `RIVER_SKILLS/*.md`
- build an Ask River context preview before any model call

The layer does not own:

- Obsidian file IO
- provider API calls
- embeddings
- vector databases
- TUI rendering
- bridge / agent process control

## Retrieval Strategy

Keyword retrieval remains the default path. The preview combines:

1. current task thread markdown
2. discovered project context files
3. parsed memory facts
4. parsed decisions
5. parsed skills
6. keyword search results

Embeddings can be added later as an optional source feeding the same preview shape.

## Why This Is Not Full RAG

The goal is to keep River useful for agent coordination without making every task depend on indexing jobs, vector stores, chunk tuning, or embedding costs.

River should prefer explicit project context, decisions, actions, and skills before broad semantic search. Keyword search is enough for the first usable version and easier to inspect when an answer is wrong.

## Next Step

After Phase 2, the TUI can show the same context preview that Obsidian uses before Ask River. This keeps the future TUI and current Obsidian plugin aligned around one core knowledge model.
