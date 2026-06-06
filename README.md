# Local River

Local River is an Obsidian plugin for task-centered AI work. It keeps the working record in Markdown so task threads, decisions, actions, and reviewed pattern knowledge stay inspectable inside the Vault.

## Markdown-First River Workspace

Local River stores its project memory under `River/`:

- Task threads capture the active work context and AI exchange history.
- Decisions record durable project choices.
- Actions track follow-up work discovered during a task.
- Reviewed pattern knowledge stores approved snippets and practices for later retrieval.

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
3. Open the Local River workspace.
4. Create a smoke-test task.
5. Confirm a `River/` folder is created and the task thread appears as Markdown.
6. Add or inspect a decision, action, or reviewed pattern note if that workflow is part of the build being verified.

## Privacy

Local River does not send the full Vault to a model provider. River calls include the current task thread and selected retrieval snippets.

API keys are stored in plugin data, not River Markdown files.

Use excluded paths for private, diary, finance, and other sensitive folders.
