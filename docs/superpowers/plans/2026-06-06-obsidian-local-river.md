# Obsidian Local River MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an Obsidian plugin named Local River that provides a Markdown-first River Task Workspace for task threads, decisions, open actions, provider-backed River turns, Vault retrieval, and reviewed pattern promotion.

**Architecture:** Use a TypeScript Obsidian plugin with no runtime framework. Keep knowledge data in Markdown under `River/`, store API secrets through Obsidian plugin data, and isolate domain logic into testable services that do not depend on DOM APIs.

**Tech Stack:** TypeScript, Obsidian plugin API, esbuild, Vitest, jsdom, Obsidian `requestUrl`, Obsidian `Vault`/`FileManager` APIs.

---

## Source References

- Obsidian official "Build a plugin" guide: https://docs.obsidian.md/Plugins/Getting%20started/Build%20a%20plugin
- Obsidian official manifest reference: https://docs.obsidian.md/Reference/Manifest
- Obsidian sample plugin repository: https://github.com/obsidianmd/obsidian-sample-plugin
- Obsidian plugin self-critique checklist: https://docs.obsidian.md/oo/plugin

Key constraints used in this plan:

- Develop and test against a separate development Vault before touching the user's main Vault.
- Build from TypeScript into `main.js` with the sample-plugin style.
- `manifest.json` must include required plugin fields and the plugin id must be lowercase hyphenated.
- Use `requestUrl` instead of `fetch` or Axios inside the plugin.
- Use `Plugin.loadData()` and `Plugin.saveData()` for plugin configuration and secrets.
- Use `Vault` and `FileManager` APIs rather than hardcoded `.obsidian` paths.
- Keep `main.ts` small by splitting focused files.
- Do not include generated `main.js` in the repo.

## File Structure

Create or modify these files:

```text
.gitignore
README.md
manifest.json
package.json
tsconfig.json
esbuild.config.mjs
versions.json
vitest.config.ts
styles.css
src/main.ts
src/constants.ts
src/types.ts
src/settings/defaults.ts
src/settings/settingsStore.ts
src/settings/RiverSettingTab.ts
src/markdown/taskThreadMarkdown.ts
src/vault/riverPaths.ts
src/vault/RiverVault.ts
src/services/taskThreadService.ts
src/services/actionSyncService.ts
src/services/keywordRetriever.ts
src/services/contextBuilder.ts
src/services/riverAgent.ts
src/providers/types.ts
src/providers/http.ts
src/providers/openaiCompatibleProvider.ts
src/providers/anthropicProvider.ts
src/providers/geminiProvider.ts
src/providers/providerRegistry.ts
src/ui/RiverWorkspaceView.ts
src/ui/renderers.ts
tests/mocks/obsidian.ts
tests/setup.ts
tests/scaffold.test.ts
tests/markdown/taskThreadMarkdown.test.ts
tests/vault/riverPaths.test.ts
tests/services/taskThreadService.test.ts
tests/services/actionSyncService.test.ts
tests/services/keywordRetriever.test.ts
tests/services/contextBuilder.test.ts
tests/providers/providerRegistry.test.ts
tests/ui/RiverWorkspaceView.test.ts
```

Responsibility boundaries:

- `src/main.ts`: plugin lifecycle, view registration, settings tab, commands.
- `src/settings/*`: durable plugin settings, provider profiles, secret handling.
- `src/markdown/*`: pure string builders and parsers for task thread Markdown.
- `src/vault/*`: path normalization and Obsidian Vault file operations.
- `src/services/*`: task workflows, action sync, retrieval, context assembly, River orchestration.
- `src/providers/*`: model-provider request formatting and response parsing.
- `src/ui/*`: DOM rendering for the three-panel workspace.

## Task 1: Scaffold the Obsidian Plugin Project

**Files:**
- Modify: `.gitignore`
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `esbuild.config.mjs`
- Create: `manifest.json`
- Create: `versions.json`
- Create: `vitest.config.ts`
- Create: `styles.css`
- Create: `src/main.ts`
- Create: `src/constants.ts`
- Create: `tests/mocks/obsidian.ts`
- Create: `tests/setup.ts`

- [ ] **Step 1: Write the initial plugin manifest**

Create `manifest.json`:

```json
{
  "id": "local-river",
  "name": "Local River",
  "version": "0.1.0",
  "minAppVersion": "1.7.2",
  "description": "Task-centered River workspace for Markdown-first AI work in your Vault.",
  "author": "ELAINA",
  "authorUrl": "",
  "isDesktopOnly": false
}
```

- [ ] **Step 2: Add package and build scripts**

Create `package.json`:

```json
{
  "name": "local-river",
  "version": "0.1.0",
  "description": "Task-centered River workspace for Markdown-first AI work in Obsidian.",
  "main": "main.js",
  "scripts": {
    "dev": "node esbuild.config.mjs",
    "build": "tsc -noEmit -skipLibCheck && node esbuild.config.mjs production",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "tsc -noEmit -skipLibCheck"
  },
  "keywords": [
    "obsidian",
    "river",
    "agent"
  ],
  "author": "ELAINA",
  "license": "MIT",
  "devDependencies": {
    "@types/node": "^20.14.10",
    "builtin-modules": "^3.3.0",
    "esbuild": "^0.25.0",
    "jsdom": "^24.1.0",
    "obsidian": "latest",
    "tslib": "^2.6.3",
    "typescript": "^5.5.4",
    "vitest": "^2.0.5"
  }
}
```

- [ ] **Step 3: Add TypeScript, esbuild, and Vitest config**

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "inlineSourceMap": true,
    "inlineSources": true,
    "module": "ESNext",
    "target": "ES2022",
    "allowJs": false,
    "noImplicitAny": true,
    "moduleResolution": "Bundler",
    "importHelpers": true,
    "isolatedModules": true,
    "strictNullChecks": true,
    "lib": ["DOM", "ES2022"],
    "types": ["node", "vitest/globals"]
  },
  "include": ["src/**/*.ts", "tests/**/*.ts", "vitest.config.ts"]
}
```

Create `esbuild.config.mjs`:

```js
import esbuild from "esbuild";
import process from "node:process";
import builtins from "builtin-modules";

const banner = `/*
THIS IS A GENERATED/BUNDLED FILE BY ESBUILD
if you want to view the source, please visit the github repository
*/`;

const prod = process.argv[2] === "production";

const context = await esbuild.context({
  banner: { js: banner },
  entryPoints: ["src/main.ts"],
  bundle: true,
  external: [
    "obsidian",
    "electron",
    "@codemirror/autocomplete",
    "@codemirror/collab",
    "@codemirror/commands",
    "@codemirror/language",
    "@codemirror/lint",
    "@codemirror/search",
    "@codemirror/state",
    "@codemirror/view",
    "@lezer/common",
    "@lezer/highlight",
    "@lezer/lr",
    ...builtins
  ],
  format: "cjs",
  target: "es2022",
  logLevel: "info",
  sourcemap: prod ? false : "inline",
  treeShaking: true,
  outfile: "main.js"
});

if (prod) {
  await context.rebuild();
  await context.dispose();
} else {
  await context.watch();
}
```

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["tests/setup.ts"]
  },
  resolve: {
    alias: {
      obsidian: resolve(__dirname, "tests/mocks/obsidian.ts")
    }
  }
});
```

- [ ] **Step 4: Add generated-file ignores and starter source files**

Modify `.gitignore` to contain:

```gitignore
.superpowers/
node_modules/
main.js
coverage/
*.tsbuildinfo
```

Create `versions.json`:

```json
{
  "0.1.0": "1.7.2"
}
```

Create `styles.css`:

```css
.local-river-workspace {
  display: grid;
  grid-template-columns: minmax(180px, 240px) minmax(320px, 1fr) minmax(220px, 300px);
  gap: 12px;
  height: 100%;
  padding: 12px;
}

.local-river-panel {
  border: 1px solid var(--background-modifier-border);
  border-radius: 6px;
  overflow: auto;
  padding: 12px;
}

.local-river-panel-title {
  color: var(--text-muted);
  font-size: var(--font-ui-small);
  font-weight: 600;
  margin-bottom: 8px;
  text-transform: uppercase;
}
```

Create `src/constants.ts`:

```ts
export const VIEW_TYPE_RIVER_WORKSPACE = "local-river-workspace";
export const PLUGIN_NAME = "Local River";
```

Create `src/main.ts`:

```ts
import { Notice, Plugin } from "obsidian";
import { PLUGIN_NAME } from "./constants";

export default class LocalRiverPlugin extends Plugin {
  async onload(): Promise<void> {
    this.addRibbonIcon("workflow", PLUGIN_NAME, () => {
      new Notice("Local River loaded");
    });
  }
}
```

Create `tests/mocks/obsidian.ts`:

```ts
export interface WorkspaceLeaf {
  setViewState(state: unknown): Promise<void>;
}

export interface TAbstractFile {
  path: string;
}

export interface TFile extends TAbstractFile {
  basename: string;
  extension: string;
}

export interface Vault {
  getAbstractFileByPath(path: string): TAbstractFile | null;
  createFolder(path: string): Promise<void>;
  create(path: string, content: string): Promise<TFile>;
  read(file: TFile): Promise<string>;
  process(file: TFile, update: (content: string) => string): Promise<string>;
  getMarkdownFiles(): TFile[];
}

export class Notice {
  constructor(public message: string) {}
}

export class Plugin {
  app: {
    vault?: Vault;
    workspace?: {
      getRightLeaf(split: boolean): WorkspaceLeaf;
      revealLeaf(leaf: WorkspaceLeaf): void;
    };
  } = {};
  addRibbonIcon(): HTMLElement {
    return document.createElement("button");
  }
  addCommand(_command: unknown): void {}
  addSettingTab(): void {}
  registerView(): void {}
  registerEvent(): void {}
  loadData(): Promise<unknown> {
    return Promise.resolve(undefined);
  }
  saveData(): Promise<void> {
    return Promise.resolve();
  }
}

export class PluginSettingTab {
  containerEl: HTMLElement = document.createElement("div");
  constructor(public app: unknown, public plugin: Plugin) {}
  display(): void {}
}

export class Setting {
  constructor(public containerEl: HTMLElement) {}
  setName(): this {
    return this;
  }
  setDesc(): this {
    return this;
  }
  addText(callback?: (component: { setValue(value: string): void; onChange(callback: (value: string) => void): void }) => void): this {
    callback?.({ setValue: () => undefined, onChange: () => undefined });
    return this;
  }
  addDropdown(callback?: (component: { addOption(value: string, display: string): void; setValue(value: string): void; onChange(callback: (value: string) => void): void }) => void): this {
    callback?.({ addOption: () => undefined, setValue: () => undefined, onChange: () => undefined });
    return this;
  }
  addButton(callback?: (component: { setButtonText(value: string): void; onClick(callback: () => void): void }) => void): this {
    callback?.({ setButtonText: () => undefined, onClick: () => undefined });
    return this;
  }
}

export class ItemView {
  contentEl: HTMLElement = document.createElement("div");
  constructor(public leaf: unknown) {}
  getViewType(): string {
    return "";
  }
  getDisplayText(): string {
    return "";
  }
  async onOpen(): Promise<void> {}
  async onClose(): Promise<void> {}
}

export function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\/|\/$/g, "");
}

export interface RequestUrlParam {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

export async function requestUrl(_params: RequestUrlParam): Promise<{ json: unknown; text: string; status: number }> {
  return { json: {}, text: "", status: 200 };
}
```

Create `tests/setup.ts`:

```ts
import { beforeEach } from "vitest";

declare global {
  interface HTMLElement {
    empty(): void;
    addClass(className: string): void;
    createDiv(options?: { cls?: string; text?: string }): HTMLDivElement;
    createEl<K extends keyof HTMLElementTagNameMap>(
      tag: K,
      options?: { cls?: string; text?: string; attr?: Record<string, string> }
    ): HTMLElementTagNameMap[K];
  }
}

HTMLElement.prototype.empty = function empty(): void {
  this.innerHTML = "";
};

HTMLElement.prototype.addClass = function addClass(className: string): void {
  this.classList.add(...className.split(/\s+/).filter(Boolean));
};

HTMLElement.prototype.createDiv = function createDiv(options = {}): HTMLDivElement {
  const element = document.createElement("div");
  if (options.cls) element.className = options.cls;
  if (options.text) element.textContent = options.text;
  this.appendChild(element);
  return element;
};

HTMLElement.prototype.createEl = function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options: { cls?: string; text?: string; attr?: Record<string, string> } = {}
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (options.cls) element.className = options.cls;
  if (options.text) element.textContent = options.text;
  for (const [key, value] of Object.entries(options.attr ?? {})) {
    element.setAttribute(key, value);
  }
  this.appendChild(element);
  return element;
};

beforeEach(() => {
  document.body.innerHTML = "";
});
```

Create `tests/scaffold.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { PLUGIN_NAME, VIEW_TYPE_RIVER_WORKSPACE } from "../src/constants";

describe("scaffold", () => {
  it("defines stable plugin constants", () => {
    expect(PLUGIN_NAME).toBe("Local River");
    expect(VIEW_TYPE_RIVER_WORKSPACE).toBe("local-river-workspace");
  });
});
```

- [ ] **Step 5: Install dependencies and verify the scaffold**

Run:

```powershell
npm install
npm test
npm run build
```

Expected:

```text
tests/scaffold.test.ts passes
main.js created by esbuild
```

- [ ] **Step 6: Commit the scaffold**

```powershell
git add .gitignore manifest.json package.json package-lock.json tsconfig.json esbuild.config.mjs versions.json vitest.config.ts styles.css src tests
git commit -m "chore: scaffold local river plugin"
```

## Task 2: Add Settings and Provider Profiles

**Files:**
- Create: `src/types.ts`
- Create: `src/settings/defaults.ts`
- Create: `src/settings/settingsStore.ts`
- Create: `src/settings/RiverSettingTab.ts`
- Modify: `src/main.ts`
- Test: `tests/settings/settingsStore.test.ts`

- [ ] **Step 1: Write failing settings tests**

Create `tests/settings/settingsStore.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../../src/settings/defaults";
import { mergeSettings } from "../../src/settings/settingsStore";

describe("mergeSettings", () => {
  it("uses default providers when saved data is empty", () => {
    const result = mergeSettings(undefined);
    expect(result.defaultProviderId).toBe("openai");
    expect(result.providers.map((provider) => provider.id)).toEqual(["openai", "anthropic", "gemini"]);
  });

  it("preserves user provider order and fills missing folders", () => {
    const result = mergeSettings({
      providers: [{ id: "deepseek", type: "openai-compatible", name: "DeepSeek", baseUrl: "https://api.deepseek.com", apiKey: "", defaultModel: "deepseek-chat" }],
      defaultProviderId: "deepseek"
    });
    expect(result.providers[0].id).toBe("deepseek");
    expect(result.riverRoot).toBe(DEFAULT_SETTINGS.riverRoot);
  });
});
```

Run:

```powershell
npm test -- tests/settings/settingsStore.test.ts
```

Expected: FAIL because `src/settings/defaults.ts` does not exist.

- [ ] **Step 2: Implement settings types and defaults**

Create `src/types.ts`:

```ts
export type ProviderType = "openai-compatible" | "anthropic" | "gemini";

export interface ProviderProfile {
  id: string;
  type: ProviderType;
  name: string;
  baseUrl?: string;
  apiKey: string;
  defaultModel: string;
}

export interface RiverSettings {
  riverRoot: string;
  defaultProviderId: string;
  excludedPaths: string[];
  keywordResultLimit: number;
  providers: ProviderProfile[];
}

export interface TaskThreadMeta {
  title: string;
  status: "active" | "waiting" | "blocked" | "closed";
  providerId: string;
  model: string;
  created: string;
  updated: string;
}

export interface RiverTurn {
  timestamp: string;
  providerId: string;
  model: string;
  prompt: string;
  response: string;
  sources: ContextSource[];
}

export interface ContextSource {
  path: string;
  title: string;
  score: number;
  excerpt: string;
}
```

Create `src/settings/defaults.ts`:

```ts
import type { RiverSettings } from "../types";

export const DEFAULT_SETTINGS: RiverSettings = {
  riverRoot: "River",
  defaultProviderId: "openai",
  excludedPaths: ["Private", "Diary", "Finance", ".obsidian"],
  keywordResultLimit: 8,
  providers: [
    {
      id: "openai",
      type: "openai-compatible",
      name: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "",
      defaultModel: "gpt-4.1"
    },
    {
      id: "anthropic",
      type: "anthropic",
      name: "Anthropic",
      apiKey: "",
      defaultModel: "claude-3-7-sonnet-latest"
    },
    {
      id: "gemini",
      type: "gemini",
      name: "Gemini",
      apiKey: "",
      defaultModel: "gemini-2.0-flash"
    }
  ]
};
```

Create `src/settings/settingsStore.ts`:

```ts
import type { RiverSettings } from "../types";
import { DEFAULT_SETTINGS } from "./defaults";

export function mergeSettings(saved: Partial<RiverSettings> | undefined): RiverSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    excludedPaths: saved?.excludedPaths ?? DEFAULT_SETTINGS.excludedPaths,
    providers: saved?.providers ?? DEFAULT_SETTINGS.providers
  };
}
```

- [ ] **Step 3: Add a settings tab that saves API secrets through plugin data**

Create `src/settings/RiverSettingTab.ts`:

```ts
import { PluginSettingTab, Setting } from "obsidian";
import type LocalRiverPlugin from "../main";

export class RiverSettingTab extends PluginSettingTab {
  constructor(plugin: LocalRiverPlugin) {
    super(plugin.app, plugin);
    this.plugin = plugin;
  }

  private plugin: LocalRiverPlugin;

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("River folder")
      .setDesc("Folder used for task threads, actions, decisions, and patterns.")
      .addText((text) => {
        text.setValue(this.plugin.settings.riverRoot);
        text.onChange(async (value: string) => {
          this.plugin.settings.riverRoot = value.trim() || "River";
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName("Default provider")
      .setDesc("Provider used when a task does not override it.")
      .addDropdown((dropdown) => {
        for (const provider of this.plugin.settings.providers) {
          dropdown.addOption(provider.id, provider.name);
        }
        dropdown.setValue(this.plugin.settings.defaultProviderId);
        dropdown.onChange(async (value: string) => {
          this.plugin.settings.defaultProviderId = value;
          await this.plugin.saveSettings();
        });
      });
  }
}
```

Modify `src/main.ts`:

```ts
import { Notice, Plugin } from "obsidian";
import { PLUGIN_NAME } from "./constants";
import type { RiverSettings } from "./types";
import { RiverSettingTab } from "./settings/RiverSettingTab";
import { mergeSettings } from "./settings/settingsStore";

export default class LocalRiverPlugin extends Plugin {
  settings!: RiverSettings;

  async onload(): Promise<void> {
    this.settings = mergeSettings((await this.loadData()) as Partial<RiverSettings> | undefined);
    this.addSettingTab(new RiverSettingTab(this));
    this.addRibbonIcon("workflow", PLUGIN_NAME, () => {
      new Notice("Local River loaded");
    });
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }
}
```

- [ ] **Step 4: Run tests and commit**

```powershell
npm test -- tests/settings/settingsStore.test.ts
npm run build
git add src tests
git commit -m "feat: add river settings"
```

Expected: settings tests pass and build exits 0.

## Task 3: Implement Markdown Thread Builders

**Files:**
- Create: `src/markdown/taskThreadMarkdown.ts`
- Test: `tests/markdown/taskThreadMarkdown.test.ts`

- [ ] **Step 1: Write failing Markdown builder tests**

Create `tests/markdown/taskThreadMarkdown.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { appendRiverTurn, createTaskThreadMarkdown, extractOpenActions } from "../../src/markdown/taskThreadMarkdown";

describe("task thread Markdown", () => {
  it("creates a task thread with frontmatter and required sections", () => {
    const markdown = createTaskThreadMarkdown({
      title: "Investigate API latency",
      status: "active",
      providerId: "openai",
      model: "gpt-4.1",
      created: "2026-06-06",
      updated: "2026-06-06"
    });
    expect(markdown).toContain("type: task-thread");
    expect(markdown).toContain("# Investigate API latency");
    expect(markdown).toContain("## Current Goal");
    expect(markdown).toContain("## Actions");
  });

  it("appends a River turn with provider, model, sources, prompt, and response", () => {
    const base = createTaskThreadMarkdown({
      title: "Task",
      status: "active",
      providerId: "openai",
      model: "gpt-4.1",
      created: "2026-06-06",
      updated: "2026-06-06"
    });
    const updated = appendRiverTurn(base, {
      timestamp: "2026-06-06 01:12",
      providerId: "openai",
      model: "gpt-4.1",
      prompt: "What changed?",
      response: "Check the release note.",
      sources: [{ path: "LLMWiki/Douyin/a.md", title: "A", score: 4, excerpt: "release note" }]
    });
    expect(updated).toContain("### 2026-06-06 01:12");
    expect(updated).toContain("- Provider: openai");
    expect(updated).toContain("[[LLMWiki/Douyin/a.md|A]]");
    expect(updated).toContain("Check the release note.");
  });

  it("extracts open action checkbox lines", () => {
    const actions = extractOpenActions("## Actions\n\n- [ ] First action\n- [x] Done action\n- [ ] Second action\n");
    expect(actions.map((action) => action.text)).toEqual(["First action", "Second action"]);
  });
});
```

Run:

```powershell
npm test -- tests/markdown/taskThreadMarkdown.test.ts
```

Expected: FAIL because the module does not exist.

- [ ] **Step 2: Implement pure Markdown helpers**

Create `src/markdown/taskThreadMarkdown.ts`:

```ts
import type { RiverTurn, TaskThreadMeta } from "../types";

const SECTIONS = [
  "Current Goal",
  "Background",
  "Known Constraints",
  "Pinned Context",
  "Investigation Log",
  "River Turns",
  "Decisions",
  "Actions",
  "Pattern Candidates",
  "Final Summary"
];

export interface OpenAction {
  text: string;
  raw: string;
}

export function createTaskThreadMarkdown(meta: TaskThreadMeta): string {
  const sectionBody = SECTIONS.map((section) => `## ${section}\n`).join("\n");
  return `---\nriver:\n  type: task-thread\n  status: ${meta.status}\n  provider: ${meta.providerId}\n  model: ${meta.model}\n  created: ${meta.created}\n  updated: ${meta.updated}\n  tags:\n    - river\n---\n\n# ${meta.title}\n\n${sectionBody}`;
}

export function appendRiverTurn(markdown: string, turn: RiverTurn): string {
  const sources = turn.sources
    .map((source) => `- [[${source.path}|${source.title}]] (score: ${source.score}) - ${source.excerpt}`)
    .join("\n");
  const block = `\n### ${turn.timestamp}\n\n- Provider: ${turn.providerId}\n- Model: ${turn.model}\n\n#### Prompt\n\n${turn.prompt}\n\n#### Sources\n\n${sources || "- No sources used"}\n\n#### Response\n\n${turn.response}\n`;
  return insertIntoSection(markdown, "River Turns", block);
}

export function extractOpenActions(markdown: string): OpenAction[] {
  return markdown
    .split(/\r?\n/)
    .filter((line) => /^- \[ \] .+/.test(line.trim()))
    .map((raw) => ({ raw, text: raw.replace(/^- \[ \] /, "").trim() }));
}

export function insertIntoSection(markdown: string, section: string, block: string): string {
  const heading = `## ${section}`;
  const index = markdown.indexOf(heading);
  if (index === -1) {
    return `${markdown.trimEnd()}\n\n${heading}\n${block}`;
  }
  const start = index + heading.length;
  const nextHeading = markdown.slice(start).search(/\n## /);
  if (nextHeading === -1) {
    return `${markdown.slice(0, start).trimEnd()}\n${block}\n`;
  }
  const insertAt = start + nextHeading;
  return `${markdown.slice(0, insertAt).trimEnd()}\n${block}\n${markdown.slice(insertAt).trimStart()}`;
}
```

- [ ] **Step 3: Run tests and commit**

```powershell
npm test -- tests/markdown/taskThreadMarkdown.test.ts
npm run build
git add src/markdown tests/markdown
git commit -m "feat: add task thread markdown helpers"
```

Expected: Markdown tests pass and build exits 0.

## Task 4: Implement River Paths and Vault File Adapter

**Files:**
- Create: `src/vault/riverPaths.ts`
- Create: `src/vault/RiverVault.ts`
- Test: `tests/vault/riverPaths.test.ts`

- [ ] **Step 1: Write failing path tests**

Create `tests/vault/riverPaths.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildRiverPaths, slugifyTitle } from "../../src/vault/riverPaths";

describe("river paths", () => {
  it("normalizes default River paths", () => {
    expect(buildRiverPaths("River")).toEqual({
      root: "River",
      threads: "River/Threads",
      decisions: "River/Decisions",
      actions: "River/Actions",
      openActions: "River/Actions/open.md",
      doneActions: "River/Actions/done.md",
      patterns: "River/Patterns",
      settings: "River/Settings"
    });
  });

  it("creates stable title slugs", () => {
    expect(slugifyTitle("本地 Obsidian River MVP")).toBe("本地-obsidian-river-mvp");
  });
});
```

Run:

```powershell
npm test -- tests/vault/riverPaths.test.ts
```

Expected: FAIL because the module does not exist.

- [ ] **Step 2: Implement path helpers and Vault adapter**

Create `src/vault/riverPaths.ts`:

```ts
import { normalizePath } from "obsidian";

export interface RiverPaths {
  root: string;
  threads: string;
  decisions: string;
  actions: string;
  openActions: string;
  doneActions: string;
  patterns: string;
  settings: string;
}

export function buildRiverPaths(root: string): RiverPaths {
  const normalizedRoot = normalizePath(root || "River");
  return {
    root: normalizedRoot,
    threads: normalizePath(`${normalizedRoot}/Threads`),
    decisions: normalizePath(`${normalizedRoot}/Decisions`),
    actions: normalizePath(`${normalizedRoot}/Actions`),
    openActions: normalizePath(`${normalizedRoot}/Actions/open.md`),
    doneActions: normalizePath(`${normalizedRoot}/Actions/done.md`),
    patterns: normalizePath(`${normalizedRoot}/Patterns`),
    settings: normalizePath(`${normalizedRoot}/Settings`)
  };
}

export function slugifyTitle(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}
```

Create `src/vault/RiverVault.ts`:

```ts
import type { TAbstractFile, TFile, Vault } from "obsidian";
import { normalizePath } from "obsidian";

export interface RiverVault {
  ensureFolder(path: string): Promise<void>;
  read(path: string): Promise<string>;
  write(path: string, content: string): Promise<void>;
  process(path: string, update: (content: string) => string): Promise<void>;
  exists(path: string): boolean;
  listMarkdownFiles(): TFile[];
}

export class ObsidianRiverVault implements RiverVault {
  constructor(private readonly vault: Vault) {}

  async ensureFolder(path: string): Promise<void> {
    const normalized = normalizePath(path);
    if (!this.vault.getAbstractFileByPath(normalized)) {
      await this.vault.createFolder(normalized);
    }
  }

  async read(path: string): Promise<string> {
    const file = this.getFile(path);
    return this.vault.read(file);
  }

  async write(path: string, content: string): Promise<void> {
    const normalized = normalizePath(path);
    const existing = this.vault.getAbstractFileByPath(normalized);
    if (existing) {
      await this.vault.process(existing as TFile, () => content);
      return;
    }
    await this.vault.create(normalized, content);
  }

  async process(path: string, update: (content: string) => string): Promise<void> {
    const file = this.getFile(path);
    await this.vault.process(file, update);
  }

  exists(path: string): boolean {
    return Boolean(this.vault.getAbstractFileByPath(normalizePath(path)));
  }

  listMarkdownFiles(): TFile[] {
    return this.vault.getMarkdownFiles();
  }

  private getFile(path: string): TFile {
    const file: TAbstractFile | null = this.vault.getAbstractFileByPath(normalizePath(path));
    if (!file || !("extension" in file)) {
      throw new Error(`File not found: ${path}`);
    }
    return file as TFile;
  }
}
```

- [ ] **Step 3: Run tests and commit**

```powershell
npm test -- tests/vault/riverPaths.test.ts
npm run build
git add src/vault tests/vault
git commit -m "feat: add river vault paths"
```

Expected: path tests pass and build exits 0.

## Task 5: Implement Task Thread Service

**Files:**
- Create: `src/services/taskThreadService.ts`
- Test: `tests/services/taskThreadService.test.ts`

- [ ] **Step 1: Write failing task service tests**

Create `tests/services/taskThreadService.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { TaskThreadService } from "../../src/services/taskThreadService";
import type { RiverVault } from "../../src/vault/RiverVault";

class MemoryVault implements RiverVault {
  files = new Map<string, string>();
  async ensureFolder(): Promise<void> {}
  async read(path: string): Promise<string> {
    return this.files.get(path) ?? "";
  }
  async write(path: string, content: string): Promise<void> {
    this.files.set(path, content);
  }
  async process(path: string, update: (content: string) => string): Promise<void> {
    this.files.set(path, update(this.files.get(path) ?? ""));
  }
  exists(path: string): boolean {
    return this.files.has(path);
  }
  listMarkdownFiles(): never[] {
    return [];
  }
}

describe("TaskThreadService", () => {
  it("creates a new task thread in River/Threads", async () => {
    const vault = new MemoryVault();
    const service = new TaskThreadService(vault, "River");
    const path = await service.createTask("Local River MVP", "openai", "gpt-4.1", "2026-06-06");
    expect(path).toBe("River/Threads/2026-06-06_local-river-mvp.md");
    expect(vault.files.get(path)).toContain("# Local River MVP");
  });

  it("appends River turns into an existing task", async () => {
    const vault = new MemoryVault();
    const service = new TaskThreadService(vault, "River");
    const path = await service.createTask("Task", "openai", "gpt-4.1", "2026-06-06");
    await service.appendTurn(path, {
      timestamp: "2026-06-06 01:12",
      providerId: "openai",
      model: "gpt-4.1",
      prompt: "Next?",
      response: "Continue.",
      sources: []
    });
    expect(vault.files.get(path)).toContain("Continue.");
  });
});
```

Run:

```powershell
npm test -- tests/services/taskThreadService.test.ts
```

Expected: FAIL because the service does not exist.

- [ ] **Step 2: Implement task creation and River turn appends**

Create `src/services/taskThreadService.ts`:

```ts
import type { RiverTurn } from "../types";
import { appendRiverTurn, createTaskThreadMarkdown } from "../markdown/taskThreadMarkdown";
import { buildRiverPaths, slugifyTitle } from "../vault/riverPaths";
import type { RiverVault } from "../vault/RiverVault";

export class TaskThreadService {
  constructor(
    private readonly vault: RiverVault,
    private readonly riverRoot: string
  ) {}

  async createTask(title: string, providerId: string, model: string, date: string): Promise<string> {
    const paths = buildRiverPaths(this.riverRoot);
    await this.vault.ensureFolder(paths.root);
    await this.vault.ensureFolder(paths.threads);
    const path = `${paths.threads}/${date}_${slugifyTitle(title)}.md`;
    const markdown = createTaskThreadMarkdown({
      title,
      status: "active",
      providerId,
      model,
      created: date,
      updated: date
    });
    await this.vault.write(path, markdown);
    return path;
  }

  async appendTurn(path: string, turn: RiverTurn): Promise<void> {
    await this.vault.process(path, (content) => appendRiverTurn(content, turn));
  }
}
```

- [ ] **Step 3: Run tests and commit**

```powershell
npm test -- tests/services/taskThreadService.test.ts
npm run build
git add src/services/taskThreadService.ts tests/services/taskThreadService.test.ts
git commit -m "feat: add task thread service"
```

Expected: task service tests pass and build exits 0.

## Task 6: Implement Open Action Sync

**Files:**
- Create: `src/services/actionSyncService.ts`
- Test: `tests/services/actionSyncService.test.ts`

- [ ] **Step 1: Write failing action sync tests**

Create `tests/services/actionSyncService.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { syncOpenActionsMarkdown } from "../../src/services/actionSyncService";

describe("syncOpenActionsMarkdown", () => {
  it("creates an open action aggregation with source links", () => {
    const result = syncOpenActionsMarkdown([
      {
        path: "River/Threads/2026-06-06_task.md",
        title: "Task",
        markdown: "## Actions\n\n- [ ] Research API\n- [x] Done item\n"
      }
    ]);
    expect(result).toContain("# Open Actions");
    expect(result).toContain("## [[River/Threads/2026-06-06_task.md|Task]]");
    expect(result).toContain("- [ ] Research API");
    expect(result).not.toContain("Done item");
  });
});
```

Run:

```powershell
npm test -- tests/services/actionSyncService.test.ts
```

Expected: FAIL because the service does not exist.

- [ ] **Step 2: Implement aggregation generation**

Create `src/services/actionSyncService.ts`:

```ts
import { extractOpenActions } from "../markdown/taskThreadMarkdown";

export interface ThreadActionSource {
  path: string;
  title: string;
  markdown: string;
}

export function syncOpenActionsMarkdown(sources: ThreadActionSource[]): string {
  const sections = sources
    .map((source) => {
      const actions = extractOpenActions(source.markdown);
      if (actions.length === 0) {
        return "";
      }
      const body = actions.map((action) => `${action.raw}\n  - source: [[${source.path}|${source.title}]]`).join("\n");
      return `## [[${source.path}|${source.title}]]\n\n${body}`;
    })
    .filter(Boolean);

  return `# Open Actions\n\n${sections.join("\n\n")}\n`;
}
```

- [ ] **Step 3: Run tests and commit**

```powershell
npm test -- tests/services/actionSyncService.test.ts
npm run build
git add src/services/actionSyncService.ts tests/services/actionSyncService.test.ts
git commit -m "feat: add open action sync"
```

Expected: action sync tests pass and build exits 0.

## Task 7: Implement Keyword Retrieval

**Files:**
- Create: `src/services/keywordRetriever.ts`
- Test: `tests/services/keywordRetriever.test.ts`

- [ ] **Step 1: Write failing retrieval tests**

Create `tests/services/keywordRetriever.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { keywordSearch } from "../../src/services/keywordRetriever";

describe("keywordSearch", () => {
  it("scores title, tag, wikilink, and body matches", () => {
    const results = keywordSearch(
      [
        { path: "A.md", title: "API latency", content: "---\ntags:\n  - river\n---\nBody with [[service-a]] details" },
        { path: "Private/B.md", title: "Secret", content: "API latency" },
        { path: "C.md", title: "Other", content: "unrelated" }
      ],
      "API service-a",
      ["Private"],
      5
    );
    expect(results[0].path).toBe("A.md");
    expect(results.some((result) => result.path === "Private/B.md")).toBe(false);
  });
});
```

Run:

```powershell
npm test -- tests/services/keywordRetriever.test.ts
```

Expected: FAIL because the module does not exist.

- [ ] **Step 2: Implement local keyword retrieval**

Create `src/services/keywordRetriever.ts`:

```ts
import type { ContextSource } from "../types";

export interface SearchableNote {
  path: string;
  title: string;
  content: string;
}

export function keywordSearch(notes: SearchableNote[], query: string, excludedPaths: string[], limit: number): ContextSource[] {
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .map((term) => term.trim())
    .filter(Boolean);

  return notes
    .filter((note) => !excludedPaths.some((excluded) => note.path.startsWith(excluded)))
    .map((note) => {
      const haystack = `${note.title}\n${note.path}\n${note.content}`.toLowerCase();
      const score = terms.reduce((total, term) => {
        const titleHit = note.title.toLowerCase().includes(term) ? 5 : 0;
        const pathHit = note.path.toLowerCase().includes(term) ? 3 : 0;
        const bodyHit = haystack.includes(term) ? 1 : 0;
        return total + titleHit + pathHit + bodyHit;
      }, 0);
      return {
        path: note.path,
        title: note.title,
        score,
        excerpt: buildExcerpt(note.content, terms)
      };
    })
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path))
    .slice(0, limit);
}

function buildExcerpt(content: string, terms: string[]): string {
  const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const match = lines.find((line) => terms.some((term) => line.toLowerCase().includes(term)));
  return (match ?? lines[0] ?? "").slice(0, 220);
}
```

- [ ] **Step 3: Run tests and commit**

```powershell
npm test -- tests/services/keywordRetriever.test.ts
npm run build
git add src/services/keywordRetriever.ts tests/services/keywordRetriever.test.ts
git commit -m "feat: add keyword retrieval"
```

Expected: retrieval tests pass and build exits 0.

## Task 8: Implement Provider Registry and API Clients

**Files:**
- Create: `src/providers/types.ts`
- Create: `src/providers/http.ts`
- Create: `src/providers/openaiCompatibleProvider.ts`
- Create: `src/providers/anthropicProvider.ts`
- Create: `src/providers/geminiProvider.ts`
- Create: `src/providers/providerRegistry.ts`
- Test: `tests/providers/providerRegistry.test.ts`

- [ ] **Step 1: Write failing provider tests**

Create `tests/providers/providerRegistry.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildProvider } from "../../src/providers/providerRegistry";

describe("buildProvider", () => {
  it("creates OpenAI-compatible providers", () => {
    const provider = buildProvider({ id: "openai", type: "openai-compatible", name: "OpenAI", baseUrl: "https://api.openai.com/v1", apiKey: "key", defaultModel: "gpt-4.1" });
    expect(provider.id).toBe("openai");
  });

  it("throws for unknown provider types", () => {
    expect(() =>
      buildProvider({ id: "x", type: "bad" as never, name: "Bad", apiKey: "", defaultModel: "x" })
    ).toThrow("Unsupported provider type: bad");
  });
});
```

Run:

```powershell
npm test -- tests/providers/providerRegistry.test.ts
```

Expected: FAIL because provider files do not exist.

- [ ] **Step 2: Implement provider interfaces**

Create `src/providers/types.ts`:

```ts
import type { ContextSource, ProviderProfile } from "../types";

export interface ProviderMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ProviderRequest {
  model: string;
  messages: ProviderMessage[];
  sources: ContextSource[];
}

export interface ProviderResponse {
  text: string;
}

export interface ModelProvider {
  id: string;
  profile: ProviderProfile;
  complete(request: ProviderRequest): Promise<ProviderResponse>;
}
```

Create `src/providers/http.ts`:

```ts
import { requestUrl } from "obsidian";

export async function postJson<T>(url: string, headers: Record<string, string>, body: unknown): Promise<T> {
  const response = await requestUrl({
    url,
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers
    },
    body: JSON.stringify(body)
  });
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Provider request failed with status ${response.status}`);
  }
  return response.json as T;
}
```

- [ ] **Step 3: Implement provider adapters**

Create `src/providers/openaiCompatibleProvider.ts`:

```ts
import type { ProviderProfile } from "../types";
import { postJson } from "./http";
import type { ModelProvider, ProviderRequest, ProviderResponse } from "./types";

interface OpenAIResponse {
  choices?: Array<{ message?: { content?: string } }>;
}

export class OpenAICompatibleProvider implements ModelProvider {
  id: string;

  constructor(public profile: ProviderProfile) {
    this.id = profile.id;
  }

  async complete(request: ProviderRequest): Promise<ProviderResponse> {
    const baseUrl = this.profile.baseUrl ?? "https://api.openai.com/v1";
    const result = await postJson<OpenAIResponse>(
      `${baseUrl.replace(/\/$/, "")}/chat/completions`,
      { Authorization: `Bearer ${this.profile.apiKey}` },
      { model: request.model, messages: request.messages }
    );
    return { text: result.choices?.[0]?.message?.content ?? "" };
  }
}
```

Create `src/providers/anthropicProvider.ts`:

```ts
import type { ProviderProfile } from "../types";
import { postJson } from "./http";
import type { ModelProvider, ProviderRequest, ProviderResponse } from "./types";

interface AnthropicResponse {
  content?: Array<{ type: string; text?: string }>;
}

export class AnthropicProvider implements ModelProvider {
  id: string;

  constructor(public profile: ProviderProfile) {
    this.id = profile.id;
  }

  async complete(request: ProviderRequest): Promise<ProviderResponse> {
    const system = request.messages.find((message) => message.role === "system")?.content ?? "";
    const messages = request.messages.filter((message) => message.role !== "system");
    const result = await postJson<AnthropicResponse>(
      "https://api.anthropic.com/v1/messages",
      {
        "x-api-key": this.profile.apiKey,
        "anthropic-version": "2023-06-01"
      },
      { model: request.model, max_tokens: 4000, system, messages }
    );
    return { text: result.content?.map((item) => item.text ?? "").join("") ?? "" };
  }
}
```

Create `src/providers/geminiProvider.ts`:

```ts
import type { ProviderProfile } from "../types";
import { postJson } from "./http";
import type { ModelProvider, ProviderRequest, ProviderResponse } from "./types";

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}

export class GeminiProvider implements ModelProvider {
  id: string;

  constructor(public profile: ProviderProfile) {
    this.id = profile.id;
  }

  async complete(request: ProviderRequest): Promise<ProviderResponse> {
    const prompt = request.messages.map((message) => `${message.role.toUpperCase()}:\n${message.content}`).join("\n\n");
    const result = await postJson<GeminiResponse>(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(request.model)}:generateContent?key=${encodeURIComponent(this.profile.apiKey)}`,
      {},
      { contents: [{ parts: [{ text: prompt }] }] }
    );
    return { text: result.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "" };
  }
}
```

Create `src/providers/providerRegistry.ts`:

```ts
import type { ProviderProfile } from "../types";
import { AnthropicProvider } from "./anthropicProvider";
import { GeminiProvider } from "./geminiProvider";
import { OpenAICompatibleProvider } from "./openaiCompatibleProvider";
import type { ModelProvider } from "./types";

export function buildProvider(profile: ProviderProfile): ModelProvider {
  if (profile.type === "openai-compatible") {
    return new OpenAICompatibleProvider(profile);
  }
  if (profile.type === "anthropic") {
    return new AnthropicProvider(profile);
  }
  if (profile.type === "gemini") {
    return new GeminiProvider(profile);
  }
  throw new Error(`Unsupported provider type: ${String(profile.type)}`);
}

export function findProviderProfile(profiles: ProviderProfile[], providerId: string): ProviderProfile {
  const profile = profiles.find((candidate) => candidate.id === providerId);
  if (!profile) {
    throw new Error(`Provider not found: ${providerId}`);
  }
  return profile;
}
```

- [ ] **Step 4: Run tests and commit**

```powershell
npm test -- tests/providers/providerRegistry.test.ts
npm run build
git add src/providers tests/providers
git commit -m "feat: add model providers"
```

Expected: provider registry tests pass and build exits 0.

## Task 9: Implement Context Builder and River Agent

**Files:**
- Create: `src/services/contextBuilder.ts`
- Create: `src/services/riverAgent.ts`
- Test: `tests/services/contextBuilder.test.ts`

- [ ] **Step 1: Write failing context tests**

Create `tests/services/contextBuilder.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildRiverMessages } from "../../src/services/contextBuilder";

describe("buildRiverMessages", () => {
  it("includes task thread, sources, and user prompt", () => {
    const messages = buildRiverMessages({
      threadMarkdown: "# Task\n\n## Current Goal\nShip MVP",
      prompt: "What is next?",
      sources: [{ path: "A.md", title: "A", score: 5, excerpt: "Use Markdown-first" }]
    });
    expect(messages[0].role).toBe("system");
    expect(messages[1].content).toContain("# Task");
    expect(messages[1].content).toContain("Use Markdown-first");
    expect(messages[1].content).toContain("What is next?");
  });
});
```

Run:

```powershell
npm test -- tests/services/contextBuilder.test.ts
```

Expected: FAIL because the context builder does not exist.

- [ ] **Step 2: Implement prompt assembly and River agent**

Create `src/services/contextBuilder.ts`:

```ts
import type { ContextSource } from "../types";
import type { ProviderMessage } from "../providers/types";

export interface BuildRiverMessagesInput {
  threadMarkdown: string;
  prompt: string;
  sources: ContextSource[];
}

export function buildRiverMessages(input: BuildRiverMessagesInput): ProviderMessage[] {
  const sourceText = input.sources
    .map((source, index) => `Source ${index + 1}: ${source.title}\nPath: ${source.path}\nScore: ${source.score}\nExcerpt: ${source.excerpt}`)
    .join("\n\n");

  return [
    {
      role: "system",
      content:
        "You are River inside Obsidian. Work on the current task thread. Keep decisions, actions, constraints, and reusable patterns explicit. Cite the provided source paths when using Vault context."
    },
    {
      role: "user",
      content: `Current task thread:\n\n${input.threadMarkdown}\n\nRetrieved Vault context:\n\n${sourceText || "No retrieved sources."}\n\nUser request:\n\n${input.prompt}`
    }
  ];
}
```

Create `src/services/riverAgent.ts`:

```ts
import type { RiverTurn } from "../types";
import type { ModelProvider } from "../providers/types";
import { buildRiverMessages } from "./contextBuilder";

export interface RunRiverInput {
  provider: ModelProvider;
  model: string;
  threadMarkdown: string;
  prompt: string;
  timestamp: string;
  sources: RiverTurn["sources"];
}

export async function runRiver(input: RunRiverInput): Promise<RiverTurn> {
  const messages = buildRiverMessages({
    threadMarkdown: input.threadMarkdown,
    prompt: input.prompt,
    sources: input.sources
  });
  const response = await input.provider.complete({
    model: input.model,
    messages,
    sources: input.sources
  });
  return {
    timestamp: input.timestamp,
    providerId: input.provider.id,
    model: input.model,
    prompt: input.prompt,
    response: response.text,
    sources: input.sources
  };
}
```

- [ ] **Step 3: Run tests and commit**

```powershell
npm test -- tests/services/contextBuilder.test.ts
npm run build
git add src/services/contextBuilder.ts src/services/riverAgent.ts tests/services/contextBuilder.test.ts
git commit -m "feat: add river context builder"
```

Expected: context tests pass and build exits 0.

## Task 10: Implement the Three-Panel Workspace UI

**Files:**
- Create: `src/ui/renderers.ts`
- Create: `src/ui/RiverWorkspaceView.ts`
- Modify: `src/main.ts`
- Test: `tests/ui/RiverWorkspaceView.test.ts`

- [ ] **Step 1: Write failing UI render tests**

Create `tests/ui/RiverWorkspaceView.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { renderWorkspaceShell } from "../../src/ui/renderers";

describe("renderWorkspaceShell", () => {
  it("renders task list, thread, and side panels", () => {
    const root = document.createElement("div");
    renderWorkspaceShell(root);
    expect(root.querySelector(".local-river-task-list")?.textContent).toContain("Tasks");
    expect(root.querySelector(".local-river-thread")?.textContent).toContain("Current thread");
    expect(root.querySelector(".local-river-side")?.textContent).toContain("Context");
  });
});
```

Run:

```powershell
npm test -- tests/ui/RiverWorkspaceView.test.ts
```

Expected: FAIL because UI files do not exist.

- [ ] **Step 2: Implement shell rendering**

Create `src/ui/renderers.ts`:

```ts
export function renderWorkspaceShell(root: HTMLElement): void {
  root.empty();
  root.addClass("local-river-workspace");

  const taskList = root.createDiv({ cls: "local-river-panel local-river-task-list" });
  taskList.createDiv({ cls: "local-river-panel-title", text: "Tasks" });
  taskList.createEl("button", { text: "New task", cls: "mod-cta" });
  taskList.createDiv({ text: "Active" });
  taskList.createDiv({ text: "Waiting" });
  taskList.createDiv({ text: "Blocked" });
  taskList.createDiv({ text: "Closed" });

  const thread = root.createDiv({ cls: "local-river-panel local-river-thread" });
  thread.createDiv({ cls: "local-river-panel-title", text: "Current thread" });
  thread.createEl("textarea", { cls: "local-river-prompt", attr: { rows: "4", placeholder: "Ask River about this task" } });
  thread.createEl("button", { text: "Ask River" });

  const side = root.createDiv({ cls: "local-river-panel local-river-side" });
  side.createDiv({ cls: "local-river-panel-title", text: "Context" });
  side.createDiv({ text: "Pinned notes" });
  side.createDiv({ text: "Decisions" });
  side.createDiv({ text: "Actions" });
  side.createDiv({ text: "Pattern candidates" });
}
```

Create `src/ui/RiverWorkspaceView.ts`:

```ts
import { ItemView, type WorkspaceLeaf } from "obsidian";
import { PLUGIN_NAME, VIEW_TYPE_RIVER_WORKSPACE } from "../constants";
import { renderWorkspaceShell } from "./renderers";

export class RiverWorkspaceView extends ItemView {
  constructor(leaf: WorkspaceLeaf) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE_RIVER_WORKSPACE;
  }

  getDisplayText(): string {
    return PLUGIN_NAME;
  }

  async onOpen(): Promise<void> {
    renderWorkspaceShell(this.contentEl);
  }
}
```

Modify `src/main.ts`:

```ts
import { Notice, Plugin, WorkspaceLeaf } from "obsidian";
import { PLUGIN_NAME, VIEW_TYPE_RIVER_WORKSPACE } from "./constants";
import type { RiverSettings } from "./types";
import { RiverSettingTab } from "./settings/RiverSettingTab";
import { mergeSettings } from "./settings/settingsStore";
import { RiverWorkspaceView } from "./ui/RiverWorkspaceView";

export default class LocalRiverPlugin extends Plugin {
  settings!: RiverSettings;

  async onload(): Promise<void> {
    this.settings = mergeSettings((await this.loadData()) as Partial<RiverSettings> | undefined);
    this.addSettingTab(new RiverSettingTab(this));
    this.registerView(VIEW_TYPE_RIVER_WORKSPACE, (leaf: WorkspaceLeaf) => new RiverWorkspaceView(leaf));
    this.addRibbonIcon("workflow", PLUGIN_NAME, () => {
      void this.activateView();
    });
    this.addCommand({
      id: "open-river-workspace",
      name: "Open task workspace",
      callback: () => {
        void this.activateView();
      }
    });
  }

  async activateView(): Promise<void> {
    const leaf = this.app.workspace.getRightLeaf(false);
    await leaf.setViewState({ type: VIEW_TYPE_RIVER_WORKSPACE, active: true });
    this.app.workspace.revealLeaf(leaf);
    new Notice("Local River workspace opened");
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }
}
```

- [ ] **Step 3: Run tests and commit**

```powershell
npm test -- tests/ui/RiverWorkspaceView.test.ts
npm run build
git add src/ui src/main.ts tests/ui
git commit -m "feat: add river workspace view"
```

Expected: UI test passes and build exits 0.

## Task 11: Wire Task Creation, Action Sync, and River Turns into UI

**Files:**
- Modify: `src/ui/RiverWorkspaceView.ts`
- Modify: `src/ui/renderers.ts`
- Modify: `src/main.ts`
- Modify: `src/services/taskThreadService.ts`
- Modify: `src/services/actionSyncService.ts`
- Modify: `src/vault/RiverVault.ts`
- Test: `tests/ui/RiverWorkspaceView.test.ts`

- [ ] **Step 1: Extend UI test for new task controls**

Add this test to `tests/ui/RiverWorkspaceView.test.ts`:

```ts
it("renders controls for provider selection and action sync", () => {
  const root = document.createElement("div");
  renderWorkspaceShell(root);
  expect(root.querySelector(".local-river-provider-select")).toBeTruthy();
  expect(root.querySelector(".local-river-sync-actions")).toBeTruthy();
});
```

Run:

```powershell
npm test -- tests/ui/RiverWorkspaceView.test.ts
```

Expected: FAIL because the controls do not exist.

- [ ] **Step 2: Add visible controls with class contracts**

Modify the thread panel block in `src/ui/renderers.ts`:

```ts
const thread = root.createDiv({ cls: "local-river-panel local-river-thread" });
thread.createDiv({ cls: "local-river-panel-title", text: "Current thread" });
thread.createEl("input", { cls: "local-river-task-title", attr: { placeholder: "Task title" } });
thread.createEl("select", { cls: "local-river-provider-select" });
thread.createEl("textarea", { cls: "local-river-prompt", attr: { rows: "4", placeholder: "Ask River about this task" } });
thread.createEl("button", { text: "New task", cls: "local-river-new-task" });
thread.createEl("button", { text: "Ask River", cls: "local-river-ask" });
thread.createEl("button", { text: "Sync actions", cls: "local-river-sync-actions" });
```

- [ ] **Step 3: Add workspace event handlers**

Extend `RiverWorkspaceView` with plugin dependencies:

```ts
export class RiverWorkspaceView extends ItemView {
  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: LocalRiverPlugin
  ) {
    super(leaf);
  }

  async onOpen(): Promise<void> {
    renderWorkspaceShell(this.contentEl);
    this.bindEvents();
  }

  private bindEvents(): void {
    const newTaskButton = this.contentEl.querySelector<HTMLButtonElement>(".local-river-new-task");
    newTaskButton?.addEventListener("click", () => {
      void this.plugin.createTaskFromWorkspace(this.contentEl);
    });
  }
}
```

Update `src/main.ts` view registration:

```ts
this.registerView(VIEW_TYPE_RIVER_WORKSPACE, (leaf: WorkspaceLeaf) => new RiverWorkspaceView(leaf, this));
```

Add imports and task creation in `src/main.ts`:

```ts
import { TaskThreadService } from "./services/taskThreadService";
import { findProviderProfile } from "./providers/providerRegistry";
import { ObsidianRiverVault } from "./vault/RiverVault";

async createTaskFromWorkspace(root: HTMLElement): Promise<void> {
  const titleInput = root.querySelector<HTMLInputElement>(".local-river-task-title");
  const title = titleInput?.value.trim();
  if (!title) {
    new Notice("Enter a task title first");
    return;
  }
  const provider = findProviderProfile(this.settings.providers, this.settings.defaultProviderId);
  const service = new TaskThreadService(new ObsidianRiverVault(this.app.vault), this.settings.riverRoot);
  const date = new Date().toISOString().slice(0, 10);
  const path = await service.createTask(title, provider.id, provider.defaultModel, date);
  new Notice(`Created River task: ${path}`);
}
```

Update the `Plugin` mock in `tests/mocks/obsidian.ts` so `this.app.vault` exists in tests:

```ts
export class Plugin {
  app: {
    vault: Vault;
    workspace: {
      getRightLeaf(split: boolean): WorkspaceLeaf;
      revealLeaf(leaf: WorkspaceLeaf): void;
    };
  } = {
    vault: {
      getAbstractFileByPath: () => null,
      createFolder: async () => undefined,
      create: async (path: string) => ({ path, basename: path, extension: "md" }),
      read: async () => "",
      process: async (_file: TFile, update: (content: string) => string) => update(""),
      getMarkdownFiles: () => []
    },
    workspace: {
      getRightLeaf: () => ({ setViewState: async () => undefined }),
      revealLeaf: () => undefined
    }
  };
  addRibbonIcon(): HTMLElement {
    return document.createElement("button");
  }
  addCommand(_command: unknown): void {}
  addSettingTab(): void {}
  registerView(): void {}
  registerEvent(): void {}
  loadData(): Promise<unknown> {
    return Promise.resolve(undefined);
  }
  saveData(): Promise<void> {
    return Promise.resolve();
  }
}
```

- [ ] **Step 4: Run tests and commit**

```powershell
npm test -- tests/ui/RiverWorkspaceView.test.ts
npm run build
git add src tests/ui
git commit -m "feat: wire workspace controls"
```

Expected: UI tests pass and build exits 0.

## Task 12: Implement Close Task and Pattern Candidate Markdown

**Files:**
- Modify: `src/markdown/taskThreadMarkdown.ts`
- Modify: `src/services/taskThreadService.ts`
- Test: `tests/markdown/taskThreadMarkdown.test.ts`

- [ ] **Step 1: Write failing close-task tests**

Add to `tests/markdown/taskThreadMarkdown.test.ts`:

```ts
import { appendFinalSummary } from "../../src/markdown/taskThreadMarkdown";

it("appends final summary and pattern candidates", () => {
  const base = createTaskThreadMarkdown({
    title: "Task",
    status: "active",
    providerId: "openai",
    model: "gpt-4.1",
    created: "2026-06-06",
    updated: "2026-06-06"
  });
  const updated = appendFinalSummary(base, {
    conclusion: "Markdown-first is accepted.",
    completedActions: ["Create design spec"],
    remainingActions: ["Build plugin"],
    decisions: ["Use task workspace layout"],
    patternCandidates: ["Thread-first local agent"],
    sources: ["[[River/Threads/task]]"]
  });
  expect(updated).toContain("Markdown-first is accepted.");
  expect(updated).toContain("- status: candidate");
  expect(updated).toContain("Thread-first local agent");
});
```

Run:

```powershell
npm test -- tests/markdown/taskThreadMarkdown.test.ts
```

Expected: FAIL because `appendFinalSummary` does not exist.

- [ ] **Step 2: Implement final summary append**

Add to `src/markdown/taskThreadMarkdown.ts`:

```ts
export interface FinalSummaryInput {
  conclusion: string;
  completedActions: string[];
  remainingActions: string[];
  decisions: string[];
  patternCandidates: string[];
  sources: string[];
}

export function appendFinalSummary(markdown: string, summary: FinalSummaryInput): string {
  const block = `\n${summary.conclusion}\n\n### Completed actions\n\n${toList(summary.completedActions)}\n\n### Remaining actions\n\n${toList(summary.remainingActions)}\n\n### Decision summary\n\n${toList(summary.decisions)}\n\n### Sources\n\n${toList(summary.sources)}\n`;
  const withSummary = insertIntoSection(markdown, "Final Summary", block);
  const candidates = summary.patternCandidates
    .map((candidate) => `\n### ${candidate}\n\n- status: candidate\n- source: current task thread\n`)
    .join("\n");
  return insertIntoSection(withSummary, "Pattern Candidates", candidates);
}

function toList(items: string[]): string {
  return items.length > 0 ? items.map((item) => `- ${item}`).join("\n") : "- None";
}
```

- [ ] **Step 3: Run tests and commit**

```powershell
npm test -- tests/markdown/taskThreadMarkdown.test.ts
npm run build
git add src/markdown tests/markdown
git commit -m "feat: add close task summary markdown"
```

Expected: close-task Markdown tests pass and build exits 0.

## Task 13: Add README and Manual Verification Path

**Files:**
- Create: `README.md`
- Modify: `package.json`

- [ ] **Step 1: Create README with privacy and development instructions**

Create `README.md`:

```md
# Local River

Local River is an Obsidian plugin for task-centered AI work. It stores task threads, decisions, actions, and reviewed pattern knowledge as Markdown under `River/`.

## Development

Use a separate development Vault before testing the plugin against important notes.

```powershell
npm install
npm run dev
```

Copy `manifest.json`, `main.js`, and `styles.css` into:

```text
<development-vault>/.obsidian/plugins/local-river/
```

Reload Obsidian and enable Local River under Community plugins.

## Privacy

Local River does not send the full Vault to a model provider. River calls include the current task thread and selected retrieval snippets. API keys are stored in plugin data, not in River Markdown files.

Use excluded paths for private, diary, finance, or sensitive folders.
```

- [ ] **Step 2: Run final verification**

```powershell
npm test
npm run build
git status --short
```

Expected:

```text
All test files pass
Build exits 0
Only README.md and package.json are modified if package metadata changed
```

- [ ] **Step 3: Commit documentation**

```powershell
git add README.md package.json
git commit -m "docs: add local river development guide"
```

## Task 14: Manual Obsidian Smoke Test

**Files:**
- No source files unless smoke test reveals a defect.

- [ ] **Step 1: Build production bundle**

```powershell
npm run build
```

Expected: `main.js` is created and build exits 0.

- [ ] **Step 2: Install into a development Vault**

Create this folder in a separate development Vault:

```text
<development-vault>/.obsidian/plugins/local-river/
```

Copy:

```text
manifest.json
main.js
styles.css
```

- [ ] **Step 3: Enable plugin and verify UI**

In Obsidian:

```text
Settings -> Community plugins -> enable Local River
```

Expected:

```text
Ribbon icon appears
Command palette includes "Open task workspace"
Workspace opens with Tasks, Current thread, and Context panels
```

- [ ] **Step 4: Verify Markdown creation in the development Vault**

Use the UI to create a task titled:

```text
Smoke test task
```

Expected file:

```text
River/Threads/<date>_smoke-test-task.md
```

Expected content:

```text
river:
  type: task-thread
  status: active
```

- [ ] **Step 5: Commit smoke-test fixes or record no source changes**

If source changes were needed:

```powershell
npm test
npm run build
git add src tests README.md
git commit -m "fix: pass obsidian smoke test"
```

If no source changes were needed:

```powershell
git status --short
```

Expected: clean working tree except ignored generated files.

## Self-Review Checklist

- Spec coverage:
  - Three-panel River Task Workspace: Task 10 and Task 11.
  - Markdown-first task threads: Task 3, Task 4, Task 5.
  - Provider profiles and per-task provider foundation: Task 2 and Task 8.
  - Full Vault keyword retrieval with excluded paths: Task 7.
  - Context assembly with citations: Task 9.
  - Open action aggregation: Task 6.
  - Pattern candidates on close: Task 12.
  - Privacy and official Obsidian API constraints: Task 1, Task 2, Task 8, Task 13.
- No database is introduced.
- API keys are not written to Markdown files.
- Generated `main.js` is ignored and copied only for local manual installation.
- Each task has a test or a manual verification command.
