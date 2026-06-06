# Local River

Local River is an Obsidian plugin for task-centered AI work. It keeps the working record in Markdown so task threads, decisions, actions, and reviewed pattern knowledge stay inspectable inside the Vault.

The current MVP wires the Local River workspace and task-thread Markdown creation. Ask River, sync actions, decisions, and reviewed pattern workflows are still early and should not be treated as complete UI flows yet.

## Markdown-First River Workspace

Local River stores its project memory under `River/`:

- Task threads capture the active work context. The MVP creates these through the workspace UI.
- Decisions record durable project choices.
- Actions track follow-up work discovered during a task.
- Reviewed pattern knowledge stores approved snippets and practices for later retrieval.

Decisions, actions, reviewed pattern knowledge, and AI exchange history are part of the Markdown-first River storage model, but their end-to-end UI workflows are not fully wired in this MVP.

## Development

Use a separate development Vault before testing Local River against important notes.

```bash
npm install
npm run dev
```

After building, copy these files into `<development-vault>/.obsidian/plugins/local-river/`:

- `manifest.json`
- `main.js`
- `styles.css`

Reload Obsidian, then enable **Local River** under **Community plugins**.

## Build And Test

```bash
npm test
npm run build
```

## Manual Verification

Use a development Vault for this smoke path:

1. Copy `manifest.json`, `main.js`, and `styles.css` into `<development-vault>/.obsidian/plugins/local-river/`.
2. Reload Obsidian and enable Local River under Community plugins.
3. Open the Local River workspace with the ribbon icon or the **Open Local River workspace** command from the command palette.
4. Enter `smoke test task` as the task title.
5. Click **New task**.
6. Confirm the task thread Markdown exists at `River/Threads/<date>_smoke-test-task.md`.

Do not use Ask River, sync actions, decisions, or reviewed pattern workflows as MVP smoke checks unless the build being verified explicitly wires those flows.

## Privacy

Local River does not send the full Vault to a model provider. River calls include the current task thread and selected retrieval snippets.

API keys are stored in plugin data, not River Markdown files.

The MVP retrieval internals use default excluded paths for common private, diary, finance, and sensitive folders. Broader sensitive-folder controls should be handled by future UI or manual configuration until those settings are exposed in the plugin.
