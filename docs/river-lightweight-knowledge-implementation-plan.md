# River Lightweight Knowledge Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add pure TypeScript knowledge-layer helpers that discover River context files, parse memory/decision/skill Markdown, and build a context preview for Ask River and the future TUI.

**Architecture:** Keep the implementation inside `src/core/knowledge` as pure functions with no Obsidian runtime dependencies. The layer accepts already-read Markdown notes, then returns structured records that Obsidian, TUI, and Bridge clients can render or pass into provider context builders.

**Tech Stack:** TypeScript, Vitest, existing `SearchableNote` and `ContextSource` shapes, Markdown-first files.

---

## File Structure

- Create `src/core/knowledge/contextFiles.ts`: discovers canonical project context files from searchable notes.
- Modify `src/core/knowledge/memory.ts`: keeps existing memory types and adds `parseMemoryDocument`.
- Create `src/core/knowledge/decisionParser.ts`: parses lightweight decision records from Markdown.
- Create `src/core/knowledge/skillParser.ts`: parses `RIVER_SKILLS/*.md` notes into `RiverSkill`.
- Create `src/core/knowledge/contextPreview.ts`: combines thread, project context, memory, decisions, skills, and keyword results into a preview structure.
- Modify `src/core/index.ts`: re-export all new types and helpers.
- Create `tests/core/knowledge.test.ts`: covers all new behavior through the core barrel export.

## Task 1: Add Knowledge Parsing Tests

**Files:**
- Create: `tests/core/knowledge.test.ts`

- [x] **Step 1: Write failing tests**

The test file imports from `../../src/core` and verifies:

- `findProjectContextFiles` returns canonical context notes in stable priority order.
- `parseMemoryDocument` reads bullet facts from `RIVER_MEMORY.md` and assigns source/update metadata.
- `parseDecisionRecords` reads decision headings and status/decision/reason bullets.
- `parseSkillDocuments` reads Markdown frontmatter and body from `RIVER_SKILLS/*.md`.
- `buildContextPreview` combines all knowledge inputs into a limited preview with counts.

- [x] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/core/knowledge.test.ts`

Expected: FAIL because the exported functions do not exist yet.

## Task 2: Implement Project Context Discovery

**Files:**
- Create: `src/core/knowledge/contextFiles.ts`
- Modify: `src/core/index.ts`

- [x] **Step 1: Implement minimal discovery**

Export:

```ts
export interface RiverProjectContextFile {
  path: string;
  title: string;
  content: string;
  kind: "river" | "agent" | "claude" | "memory" | "decisions" | "skill" | "other";
  priority: number;
}

export function findProjectContextFiles(notes: SearchableNote[]): RiverProjectContextFile[];
```

The function normalizes slashes and matches root or nested files with names such as `RIVER.md`, `.river.md`, `AGENTS.md`, `CLAUDE.md`, `RIVER_MEMORY.md`, `RIVER_DECISIONS.md`, and `RIVER_SKILLS/*.md`.

- [x] **Step 2: Run tests**

Run: `npm test -- tests/core/knowledge.test.ts`

Expected: context discovery assertions pass; other new helpers still fail.

## Task 3: Implement Memory Parsing

**Files:**
- Modify: `src/core/knowledge/memory.ts`
- Modify: `src/core/index.ts`

- [x] **Step 1: Add parser**

Export:

```ts
export interface ParseMemoryDocumentOptions {
  path?: string;
  updated?: string;
  scope?: RiverMemoryScope;
  maxCharacters?: number;
}

export function parseMemoryDocument(markdown: string, options?: ParseMemoryDocumentOptions): RiverMemoryDocument;
```

Parse non-empty bullet lines such as `- Billing schema changes require ADR approval`. Ignore task checkboxes and blank lines.

- [x] **Step 2: Run tests**

Run: `npm test -- tests/core/knowledge.test.ts`

Expected: memory assertions pass; remaining helper tests still fail.

## Task 4: Implement Decision And Skill Parsing

**Files:**
- Create: `src/core/knowledge/decisionParser.ts`
- Create: `src/core/knowledge/skillParser.ts`
- Modify: `src/core/index.ts`

- [x] **Step 1: Add decision parser**

Export:

```ts
export function parseDecisionRecords(markdown: string, path?: string): RiverDecision[];
```

Headings create decision records. Bullets with `status:`, `decision:`, `reason:`, `thread:`, `created:`, and `approvedBy:` fill fields.

- [x] **Step 2: Add skill parser**

Export:

```ts
export function parseSkillDocuments(notes: SearchableNote[]): RiverSkill[];
```

Read `name`, `description`, and `triggers` from simple YAML-style frontmatter, then keep the remaining Markdown as `body`.

- [x] **Step 3: Run tests**

Run: `npm test -- tests/core/knowledge.test.ts`

Expected: decision and skill assertions pass; preview tests still fail.

## Task 5: Implement Context Preview

**Files:**
- Create: `src/core/knowledge/contextPreview.ts`
- Modify: `src/core/index.ts`

- [x] **Step 1: Add preview builder**

Export:

```ts
export interface RiverContextPreviewInput {
  threadMarkdown: string;
  prompt: string;
  projectContextFiles?: RiverProjectContextFile[];
  memoryDocuments?: RiverMemoryDocument[];
  decisions?: RiverDecision[];
  skills?: RiverSkill[];
  keywordSources?: ContextSource[];
  limits?: RiverContextPreviewLimits;
}

export function buildContextPreview(input: RiverContextPreviewInput): RiverContextPreview;
```

The function limits each section, preserves path/source metadata, and returns counts for included and omitted items.

- [x] **Step 2: Run focused tests**

Run: `npm test -- tests/core/knowledge.test.ts`

Expected: all Phase 2 tests pass.

## Task 6: Verify Full Package

**Files:**
- Modify docs if verification reveals behavior gaps.

- [x] **Step 1: Run full tests**

Run: `npm test`

Expected: all tests pass.

- [x] **Step 2: Run TypeScript lint**

Run: `npm run lint`

Expected: exit code 0.

- [x] **Step 3: Run build**

Run: `npm run build`

Expected: exit code 0 and generated plugin bundle unchanged in Git because `main.js` is ignored.

- [x] **Step 4: Run whitespace check**

Run: `git diff --check`

Expected: no whitespace errors.

- [x] **Step 5: Commit**

Run:

```powershell
git add docs/river-lightweight-knowledge-layer.md docs/river-lightweight-knowledge-implementation-plan.md src/core tests/core/knowledge.test.ts
git commit -m "feat: add lightweight river knowledge layer"
```
