# River Core Foundation Implementation Plan

**Goal:** Establish a River Core boundary that future TypeScript + Ink + React TUI and Local Bridge packages can reuse without breaking the current Obsidian plugin.

**Architecture:** Keep the current single-package Obsidian plugin structure for this slice, but add `src/core` modules that own schemas and re-export reusable behavior. The Obsidian plugin continues importing its current modules; the new core boundary is additive and tested. Future work can move `src/core` into `packages/core` after the API stabilizes.

**Tech Stack:** TypeScript, Vitest, existing Obsidian plugin build, existing provider / markdown / search services.

## File Structure

- `src/core/schema/taskThread.ts`: task-thread and River turn schema types.
- `src/core/schema/action.ts`: action record schema types.
- `src/core/schema/decision.ts`: decision record schema types.
- `src/core/schema/agentSession.ts`: local programming-agent session schema types.
- `src/core/knowledge/memory.ts`: compact memory document schema types.
- `src/core/knowledge/skill.ts`: reusable skill schema types.
- `src/core/index.ts`: core barrel export.
- `tests/core/schema.test.ts`: schema and reusable export tests.
- `docs/river-core-foundation.md`: incremental extraction strategy.

## Task 1: Core Schema Boundary

- Write a failing test importing `RiverTaskThread`, `RiverAction`, `RiverDecision`, and `RiverAgentSession` from `src/core`.
- Verify RED with `npm test -- tests/core/schema.test.ts`.
- Implement discriminated TypeScript types with literal status unions and no runtime dependencies.
- Verify GREEN with `npm test -- tests/core/schema.test.ts`.

## Task 2: Lightweight Knowledge Schemas

- Add failing tests for `RiverMemoryDocument` and `RiverSkill`.
- Verify RED with `npm test -- tests/core/schema.test.ts`.
- Implement data-only knowledge schema modules.
- Verify GREEN with `npm test -- tests/core/schema.test.ts`.

## Task 3: Core Barrel And Reusable Exports

- Add failing tests that import existing reusable helpers from `src/core`:
  - `createTaskThreadMarkdown`
  - `keywordSearch`
  - `runRiver`
  - `syncOpenActionsMarkdown`
- Verify RED with `npm test -- tests/core/schema.test.ts`.
- Implement `src/core/index.ts` re-exports for schemas and reusable helpers.
- Verify GREEN with `npm test -- tests/core/schema.test.ts`.

## Task 4: Documentation And Verification

- Document the `src/core` extraction strategy.
- Run:

```powershell
npm test
npm run lint
npm run build
git diff --check
```

- Commit with:

```text
feat: add river core foundation
```

## Scope

This plan intentionally does not create the Ink TUI yet, does not create `packages/core`, and does not change Obsidian runtime behavior. The next plan should be `River TUI MVP`, using `src/core` as the implementation boundary.
