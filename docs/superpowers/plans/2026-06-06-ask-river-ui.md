# Ask River UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect the Local River workspace `询问 River` button to provider execution, Vault keyword retrieval, task-thread append, and action-index refresh.

**Architecture:** Keep the feature inside the current Markdown-first plugin architecture. Add small helpers in `LocalRiverPlugin` for prompt validation, thread resolution, Vault note loading, provider execution, and bounded notices; reuse existing `keywordSearch`, `runRiver`, `TaskThreadService`, `buildProvider`, and `syncOpenActions`.

**Tech Stack:** Obsidian Plugin API, TypeScript, Vitest, existing provider and Markdown services.

---

### Task 1: Ask River UI Event Wiring

**Files:**
- Modify: `src/ui/renderers.ts`
- Modify: `src/ui/RiverWorkspaceView.ts`
- Test: `tests/ui/RiverWorkspaceView.test.ts`

- [ ] Write a failing test that `.local-river-ask` is enabled while `.local-river-sync-actions` remains disabled.
- [ ] Write a failing test that clicking `.local-river-ask` calls `plugin.askRiverFromWorkspace(contentEl)`.
- [ ] Run `npm test -- tests/ui/RiverWorkspaceView.test.ts` and verify the new tests fail for the missing behavior.
- [ ] Remove the disabled attribute from the Ask River button only.
- [ ] Bind the Ask River button click to `LocalRiverPlugin.askRiverFromWorkspace`.
- [ ] Run `npm test -- tests/ui/RiverWorkspaceView.test.ts` and verify the tests pass.

### Task 2: Ask River Plugin Workflow

**Files:**
- Modify: `src/main.ts`
- Modify: `src/i18n.ts`
- Test: `tests/ui/RiverWorkspaceView.test.ts`

- [ ] Write failing tests for missing prompt and missing API key notices.
- [ ] Write a failing test where an existing task thread is found, Vault notes are keyword-searched, Provider is called, a River turn is appended, and `River/Actions/open.md` refreshes.
- [ ] Write a failing test where no task thread exists and the plugin creates one before asking River.
- [ ] Run `npm test -- tests/ui/RiverWorkspaceView.test.ts` and verify failures are for missing Ask River implementation.
- [ ] Implement `askRiverFromWorkspace(root)` with bounded validation and request-state button disabling.
- [ ] Implement helpers for selected Provider lookup, task-thread path resolution by slug, note loading, and timestamp generation.
- [ ] Run `npm test -- tests/ui/RiverWorkspaceView.test.ts` and verify the tests pass.

### Task 3: Documentation And Build Copy

**Files:**
- Modify: `README.md`
- Generated/copy: `main.js`, `styles.css`, `manifest.json` copied into the Obsidian Vault plugin folder after build.

- [ ] Update README to document how to use `询问 River`, what context is sent, and where the response is written.
- [ ] Run `npm test`.
- [ ] Run `npm run lint`.
- [ ] Run `npm run build`.
- [ ] Run `git diff --check`.
- [ ] Copy `manifest.json`, `main.js`, and `styles.css` into `C:\Users\ELAINA\Documents\Obsidian Vault\.obsidian\plugins\local-river`.
- [ ] Verify the copied `main.js` contains Ask River workflow strings/functions.
