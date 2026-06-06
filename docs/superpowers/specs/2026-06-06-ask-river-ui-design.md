# Ask River UI Design

## Goal

Enable the Local River workspace `询问 River` button to call the selected model provider, use the current task thread and keyword-retrieved Vault notes as context, and append the response back into the task thread Markdown.

## Scope

This iteration keeps the existing Markdown-first MVP shape. It does not add a database, task list selection, streaming responses, manual action sync, embedding search, or decision approval UI.

## Workflow

1. The user opens the Local River workspace.
2. The user enters a task title, selects a Provider, and enters a prompt.
3. The plugin resolves the current task thread by matching the title slug under `River/Threads`.
4. If no thread exists, the plugin creates one using the selected Provider and model.
5. The plugin reads the task thread Markdown.
6. The plugin keyword-searches Vault Markdown files using the prompt, respecting `excludedPaths` and `keywordResultLimit`.
7. The plugin builds a Provider from the selected Provider profile and calls `runRiver`.
8. The plugin appends the returned `RiverTurn` to `## River 回合` or `## River Turns`, preserving the task file language.
9. The plugin refreshes `River/Actions/open.md`.

## Current Thread Resolution

The workspace does not yet have a full task list. For this iteration, the current thread is derived from the task title input:

- Slugify the task title with the existing `slugifyTitle`.
- Search `River/Threads` Markdown files whose basename matches `YYYY-MM-DD_<slug>` or `YYYY-MM-DD_<slug>-N`.
- Pick the lexicographically latest path, which gives the newest date/suffix in the existing filename format.
- If no match exists, create a new task thread for today's date.

## Validation And Error Handling

- Missing Vault: show the existing vault unavailable notice.
- Missing title: show the existing enter-title notice.
- Missing prompt: show a bounded localized notice.
- Missing Provider API key: show a bounded localized notice.
- Provider/search/write failures: show a bounded localized failure notice without raw error details.
- During a request, disable the Ask River button and restore it after completion.

## Privacy

Provider API keys stay in Obsidian plugin data. Generated River Markdown only records provider id, model, prompt, response, and sanitized source references.

## Tests

Use TDD with tests for:

- Ask River button is enabled while Sync Actions remains disabled.
- Workspace view delegates Ask River clicks to the plugin.
- Missing prompt and missing API key produce bounded notices.
- Existing task thread flow searches Vault notes, calls Provider, appends `## River 回合`, and refreshes `River/Actions/open.md`.
- Missing task thread flow creates a task thread before asking River.
