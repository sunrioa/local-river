# River Core Foundation

River Core is the reusable boundary for future clients such as the Ink TUI, Local Bridge, Codex adapter, Claude Code adapter, and the existing Obsidian plugin.

## Why This Exists

The current codebase started as an Obsidian plugin. That is useful for local Markdown workflows, but the next product direction needs a core that is independent of Obsidian UI and plugin lifecycle APIs.

This first slice keeps the repository as a single package and adds `src/core` as an additive API boundary. It avoids a risky monorepo migration before the API is stable.

## Belongs In Core

- River task thread schema
- River action schema
- River decision schema
- River agent session schema
- Lightweight memory and skill schema
- Markdown task-thread helpers
- Action sync helpers
- Provider interfaces
- Keyword search
- `runRiver`

## Stays Obsidian-Specific

- Obsidian `Plugin` lifecycle
- Obsidian `Vault` adapter
- Setting tab rendering
- Workspace item view
- Notices
- Ribbon icons and command registration

## Knowledge Strategy

River avoids heavy RAG as the default knowledge layer. The foundation supports a lighter stack:

- full task history in River threads
- extracted decisions
- extracted actions
- compact `RIVER_MEMORY.md`
- reusable `RIVER_SKILLS/*.md`
- keyword / FTS search first
- embeddings later as an optional enhancement

## Migration Path

1. Keep adding reusable data types and pure functions under `src/core`.
2. Make Obsidian import reusable logic from `src/core` where it does not create circular dependencies.
3. Create `packages/core` only after the TUI has at least one real dependency on the core API.
4. Move `src/core` into `packages/core` with stable exports.
5. Add `packages/tui` with TypeScript + Ink + React.
6. Add `packages/bridge` for local agent session registration and adapters.
