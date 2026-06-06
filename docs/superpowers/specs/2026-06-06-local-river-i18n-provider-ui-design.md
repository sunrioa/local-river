# Local River i18n, Provider Settings, and UI Polish Design

## Context

The current Local River MVP can open an Obsidian workspace view and create Markdown task threads under `River/Threads/`. The visible workspace is functional but still reads like a temporary test form: duplicated task creation buttons, English labels inside a mostly Chinese Vault, uneven spacing, and no usable UI for configuring API keys.

The next iteration keeps the MVP Markdown-first and local-first. It improves the Obsidian plugin experience without claiming that Ask River, action sync, decision workflows, or pattern approval are fully wired end-to-end.

## Selected Direction

Use a compact Obsidian-native workspace layout, with a full provider configuration section in settings.

This means:

- Keep the three-panel workspace structure.
- Make the interface quieter and better aligned with Obsidian's native theme variables.
- Add a plugin language setting for Simplified Chinese and English.
- Apply translations to settings labels, workspace labels, button text, notices, and generated task-thread section headings.
- Add settings UI for OpenAI-compatible provider configuration, including base URL, API key, and default model.
- Keep provider selection per task in the workspace.
- Document exactly how to configure OpenAI-compatible remote APIs and how to use the current MVP.

## Language Support

Add a `language` field to plugin settings:

```ts
type RiverLanguage = "zh-CN" | "en";
```

Default language should be `zh-CN`, because the user's current Vault and workflow are Chinese-first.

All user-facing strings should go through a small local translation helper. The first translation surface includes:

- Settings tab labels and descriptions.
- Workspace panel titles.
- Input placeholders and aria labels.
- Buttons.
- Notices.
- Generated Markdown section headings.

Generated task-thread headings should respect the selected language at creation time. Existing task files are not migrated automatically.

Chinese section headings:

- 当前目标
- 背景
- 已知约束
- 固定上下文
- 排查记录
- River 回合
- 决策
- 行动项
- Pattern 候选
- 最终总结

English section headings remain the current headings.

Parsers must continue to support existing English task files. Action extraction should recognize both `## Actions` and `## 行动项`.

## Provider Settings

The settings tab should expose editable provider profiles for the built-in providers:

- OpenAI-compatible
- Anthropic
- Gemini

For this iteration, the key target is OpenAI-compatible remote API configuration. The OpenAI-compatible provider settings should include:

- Provider display name.
- Base URL, defaulting to `https://api.openai.com/v1`.
- API key, stored through Obsidian plugin data via existing settings persistence.
- Default model, defaulting to the current OpenAI-compatible default.
- Default provider selector.

The API key must not be written to River Markdown files. The settings UI should display the API key field as a password input if the Obsidian `Setting` text component supports it in the mock and runtime; otherwise use a normal text input for now and clearly document that it is stored in plugin data.

Provider selection in the workspace remains per task. When a task is created, the selected provider's id and default model are written to the task thread frontmatter.

## Workspace UI Polish

Use the compact Obsidian-native direction:

- Remove the duplicate New task button from the left task panel.
- Keep the left panel as a status/filter list.
- Put task creation controls together in the current-thread panel.
- Place task title and provider select on one row when space allows.
- Make the primary action visually distinct but not oversized.
- Mark unfinished buttons as disabled or clearly secondary until their workflows are wired.
- Use Obsidian CSS variables for borders, backgrounds, text colors, and accent states.
- Add a small helper/status line explaining where the task Markdown will be written.
- Make the layout responsive so narrow panes stack cleanly.

The workspace should not use marketing-style cards. It should feel like an operational Obsidian pane: compact, readable, and calm.

## OpenAI-Compatible API Key Usage

The usage documentation should explain:

1. Open Obsidian settings.
2. Go to Local River.
3. Set language if needed.
4. Under provider settings, choose OpenAI-compatible/OpenAI.
5. Set Base URL:
   - Official OpenAI: `https://api.openai.com/v1`
   - Other compatible endpoint: provider-specific `/v1` endpoint.
6. Paste API key.
7. Set default model.
8. Select that provider in the workspace before creating a task.

The document should explicitly state that task creation does not call the remote model. Remote calls only apply once Ask River is wired and invoked.

## Documentation

Replace or expand the README into a complete usage guide covering:

- Installation into an Obsidian Vault.
- Enabling the plugin.
- Language switching.
- Provider/API key configuration.
- OpenAI-compatible examples.
- Creating a task thread.
- Where Markdown files are written.
- Current MVP capability boundaries.
- Privacy notes.
- Troubleshooting common issues.

The documentation should be bilingual-friendly. Since the default language is Chinese, the README should prioritize Chinese usage instructions while retaining key English command/file names.

## Tests

Add or update focused tests for:

- Settings merge default language.
- Translation helper fallback behavior.
- Workspace rendering in Chinese and English.
- Provider settings UI writes base URL/API key/model changes into plugin settings.
- Task thread Markdown section headings in Chinese.
- Action extraction from both English and Chinese Actions sections.
- Existing English Markdown tests continue to pass.

## Out of Scope

This iteration does not implement full Ask River execution from the UI.

This iteration does not implement complete action-sync UI behavior beyond preserving existing service-level support.

This iteration does not migrate existing task-thread headings.

This iteration does not add embedding retrieval.

This iteration does not introduce a database.

## Acceptance Criteria

- User can switch Local River UI between Chinese and English from settings.
- New task threads use section headings for the selected language.
- User can configure OpenAI-compatible base URL, API key, and default model in Obsidian settings.
- Workspace UI is visually cleaner and no longer has duplicate New task controls.
- Provider selection remains available per task.
- README gives a complete Chinese-first usage guide, including remote OpenAI-compatible API key configuration.
- `npm test`, `npm run lint`, and `npm run build` pass.
