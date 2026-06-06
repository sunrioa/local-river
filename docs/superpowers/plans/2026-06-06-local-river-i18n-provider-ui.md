# Local River i18n Provider UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Chinese/English switching, OpenAI-compatible provider/API key settings, a calmer Obsidian-native workspace UI, and a complete Chinese-first usage guide.

**Architecture:** Add a small local i18n layer and pass translated UI copy through settings, workspace rendering, notices, and Markdown creation. Keep data Markdown-first under `River/`, keep API keys in Obsidian plugin data, and avoid wiring full Ask River execution in this iteration. Preserve existing English task-thread compatibility while allowing new Chinese task-thread headings.

**Tech Stack:** TypeScript, Obsidian plugin API, existing DOM renderer helpers, Vitest/jsdom, existing provider registry and Markdown service modules.

---

## Source References

- Design spec: `docs/superpowers/specs/2026-06-06-local-river-i18n-provider-ui-design.md`
- Current workspace renderer: `src/ui/renderers.ts`
- Current settings tab: `src/settings/RiverSettingTab.ts`
- Current settings model: `src/types.ts`, `src/settings/defaults.ts`, `src/settings/settingsStore.ts`
- Current Markdown helpers: `src/markdown/taskThreadMarkdown.ts`
- Current task service: `src/services/taskThreadService.ts`
- Current UI tests: `tests/ui/RiverWorkspaceView.test.ts`
- Current settings tests: `tests/settings/settingsStore.test.ts`
- Current Markdown tests: `tests/markdown/taskThreadMarkdown.test.ts`
- Obsidian sample setting controls: existing `Setting.addText`, `Setting.addDropdown`, `Setting.addButton` usage in this repo.

## File Structure

Create or modify these files:

```text
src/i18n.ts
src/types.ts
src/settings/defaults.ts
src/settings/settingsStore.ts
src/settings/RiverSettingTab.ts
src/markdown/taskThreadMarkdown.ts
src/services/taskThreadService.ts
src/main.ts
src/ui/renderers.ts
src/ui/RiverWorkspaceView.ts
styles.css
README.md
tests/mocks/obsidian.ts
tests/i18n.test.ts
tests/settings/settingsStore.test.ts
tests/settings/RiverSettingTab.test.ts
tests/markdown/taskThreadMarkdown.test.ts
tests/services/actionSyncService.test.ts
tests/ui/RiverWorkspaceView.test.ts
```

Responsibility boundaries:

- `src/i18n.ts`: language type, translation keys, translation helper, Markdown section labels.
- `src/types.ts`: durable settings type shape.
- `src/settings/*`: defaults, merge behavior, and Obsidian settings UI.
- `src/markdown/taskThreadMarkdown.ts`: language-aware task-thread creation and bilingual action-section parsing.
- `src/services/taskThreadService.ts`: pass language into Markdown creation.
- `src/main.ts`: language-aware notices and task creation.
- `src/ui/*`: translated and polished workspace rendering only.
- `README.md`: Chinese-first user guide and current MVP boundaries.

## Task 1: Add i18n Settings and Translation Helper

**Files:**
- Create: `src/i18n.ts`
- Modify: `src/types.ts`
- Modify: `src/settings/defaults.ts`
- Modify: `src/settings/settingsStore.ts`
- Test: `tests/i18n.test.ts`
- Test: `tests/settings/settingsStore.test.ts`

- [ ] **Step 1: Write failing i18n tests**

Create `tests/i18n.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { getTaskThreadSections, t } from "../src/i18n";

describe("i18n", () => {
  it("returns Chinese copy by default language key", () => {
    expect(t("zh-CN", "workspace.tasks")).toBe("任务");
    expect(t("zh-CN", "workspace.newTask")).toBe("新建任务");
  });

  it("returns English copy when English is selected", () => {
    expect(t("en", "workspace.tasks")).toBe("Tasks");
    expect(t("en", "workspace.newTask")).toBe("New task");
  });

  it("falls back to English when a key is missing", () => {
    expect(t("zh-CN", "missing.key")).toBe("missing.key");
  });

  it("exposes task thread sections for both languages", () => {
    expect(getTaskThreadSections("zh-CN")).toContain("行动项");
    expect(getTaskThreadSections("en")).toContain("Actions");
  });
});
```

Add to `tests/settings/settingsStore.test.ts`:

```ts
it("defaults to Chinese language for this Vault workflow", () => {
  const result = mergeSettings(undefined);
  expect(result.language).toBe("zh-CN");
});
```

- [ ] **Step 2: Run tests and verify failure**

Run:

```powershell
npm test -- tests/i18n.test.ts tests/settings/settingsStore.test.ts
```

Expected: FAIL because `src/i18n.ts` and `language` settings do not exist yet.

- [ ] **Step 3: Add language type to settings**

Modify `src/types.ts`:

```ts
export type ProviderType = "openai-compatible" | "anthropic" | "gemini";
export type RiverLanguage = "zh-CN" | "en";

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
  language: RiverLanguage;
  defaultProviderId: string;
  excludedPaths: string[];
  keywordResultLimit: number;
  providers: ProviderProfile[];
}
```

- [ ] **Step 4: Implement translation helper**

Create `src/i18n.ts`:

```ts
import type { RiverLanguage } from "./types";

export type TranslationKey =
  | "settings.language.name"
  | "settings.language.desc"
  | "settings.language.zh"
  | "settings.language.en"
  | "settings.riverFolder.name"
  | "settings.riverFolder.desc"
  | "settings.defaultProvider.name"
  | "settings.defaultProvider.desc"
  | "settings.providerSection.name"
  | "settings.providerSection.desc"
  | "settings.providerName.name"
  | "settings.providerName.desc"
  | "settings.baseUrl.name"
  | "settings.baseUrl.desc"
  | "settings.apiKey.name"
  | "settings.apiKey.desc"
  | "settings.defaultModel.name"
  | "settings.defaultModel.desc"
  | "workspace.tasks"
  | "workspace.active"
  | "workspace.waiting"
  | "workspace.blocked"
  | "workspace.closed"
  | "workspace.currentThread"
  | "workspace.context"
  | "workspace.newTask"
  | "workspace.askRiver"
  | "workspace.syncActions"
  | "workspace.taskTitle"
  | "workspace.provider"
  | "workspace.prompt"
  | "workspace.writeHint"
  | "workspace.currentTaskThread"
  | "workspace.keywordRetrieval"
  | "workspace.decisionsAndActions"
  | "notice.workspaceUnavailable"
  | "notice.workspaceOpened"
  | "notice.vaultUnavailable"
  | "notice.enterTaskTitle"
  | "notice.taskCreated"
  | "notice.taskCreateFailed";

const COPY: Record<RiverLanguage, Partial<Record<TranslationKey, string>>> = {
  "zh-CN": {
    "settings.language.name": "界面语言",
    "settings.language.desc": "Local River 插件界面和新建任务模板使用的语言。",
    "settings.language.zh": "中文",
    "settings.language.en": "English",
    "settings.riverFolder.name": "River 文件夹",
    "settings.riverFolder.desc": "用于保存任务线程、行动项、决策和 Pattern 的文件夹。",
    "settings.defaultProvider.name": "默认 Provider",
    "settings.defaultProvider.desc": "任务未单独选择 Provider 时使用的默认配置。",
    "settings.providerSection.name": "Provider 配置",
    "settings.providerSection.desc": "API Key 会保存到 Obsidian 插件数据，不写入 River Markdown。",
    "settings.providerName.name": "显示名称",
    "settings.providerName.desc": "Provider 在工作区下拉框中的名称。",
    "settings.baseUrl.name": "Base URL",
    "settings.baseUrl.desc": "OpenAI-compatible 接口地址，例如 https://api.openai.com/v1。",
    "settings.apiKey.name": "API Key",
    "settings.apiKey.desc": "远程模型 API Key。任务创建不会调用模型。",
    "settings.defaultModel.name": "默认模型",
    "settings.defaultModel.desc": "该 Provider 默认写入任务线程的模型名。",
    "workspace.tasks": "任务",
    "workspace.active": "进行中",
    "workspace.waiting": "等待中",
    "workspace.blocked": "已阻塞",
    "workspace.closed": "已关闭",
    "workspace.currentThread": "当前线程",
    "workspace.context": "上下文",
    "workspace.newTask": "新建任务",
    "workspace.askRiver": "询问 River",
    "workspace.syncActions": "同步行动项",
    "workspace.taskTitle": "任务标题",
    "workspace.provider": "Provider",
    "workspace.prompt": "围绕当前任务继续排查...",
    "workspace.writeHint": "新任务会写入 River/Threads，并以 Markdown 作为事实来源。",
    "workspace.currentTaskThread": "当前任务线程",
    "workspace.keywordRetrieval": "Vault 关键词检索",
    "workspace.decisionsAndActions": "决策与行动项",
    "notice.workspaceUnavailable": "Local River 工作区不可用",
    "notice.workspaceOpened": "Local River 工作区已打开",
    "notice.vaultUnavailable": "Local River 无法访问当前 Vault",
    "notice.enterTaskTitle": "请先输入任务标题",
    "notice.taskCreated": "已创建 River 任务：{path}",
    "notice.taskCreateFailed": "无法创建 River 任务，请检查 River 设置和 Vault 权限。"
  },
  en: {
    "settings.language.name": "Language",
    "settings.language.desc": "Language used by the Local River UI and new task templates.",
    "settings.language.zh": "中文",
    "settings.language.en": "English",
    "settings.riverFolder.name": "River folder",
    "settings.riverFolder.desc": "Folder used for task threads, actions, decisions, and patterns.",
    "settings.defaultProvider.name": "Default provider",
    "settings.defaultProvider.desc": "Provider used when a task does not override it.",
    "settings.providerSection.name": "Provider settings",
    "settings.providerSection.desc": "API keys are saved in Obsidian plugin data, not River Markdown.",
    "settings.providerName.name": "Display name",
    "settings.providerName.desc": "Name shown in the workspace provider picker.",
    "settings.baseUrl.name": "Base URL",
    "settings.baseUrl.desc": "OpenAI-compatible endpoint, for example https://api.openai.com/v1.",
    "settings.apiKey.name": "API key",
    "settings.apiKey.desc": "Remote model API key. Creating a task does not call the model.",
    "settings.defaultModel.name": "Default model",
    "settings.defaultModel.desc": "Model written to task threads for this provider.",
    "workspace.tasks": "Tasks",
    "workspace.active": "Active",
    "workspace.waiting": "Waiting",
    "workspace.blocked": "Blocked",
    "workspace.closed": "Closed",
    "workspace.currentThread": "Current thread",
    "workspace.context": "Context",
    "workspace.newTask": "New task",
    "workspace.askRiver": "Ask River",
    "workspace.syncActions": "Sync actions",
    "workspace.taskTitle": "Task title",
    "workspace.provider": "Provider",
    "workspace.prompt": "Ask River about this task",
    "workspace.writeHint": "New tasks are written to River/Threads with Markdown as the source of truth.",
    "workspace.currentTaskThread": "Current task thread",
    "workspace.keywordRetrieval": "Vault keyword retrieval",
    "workspace.decisionsAndActions": "Decisions and actions",
    "notice.workspaceUnavailable": "Local River workspace is unavailable",
    "notice.workspaceOpened": "Local River workspace opened",
    "notice.vaultUnavailable": "Local River vault is unavailable",
    "notice.enterTaskTitle": "Enter a task title first",
    "notice.taskCreated": "Created River task: {path}",
    "notice.taskCreateFailed": "Could not create River task. Check your River settings and vault permissions."
  }
};

const TASK_THREAD_SECTIONS: Record<RiverLanguage, string[]> = {
  "zh-CN": ["当前目标", "背景", "已知约束", "固定上下文", "排查记录", "River 回合", "决策", "行动项", "Pattern 候选", "最终总结"],
  en: ["Current Goal", "Background", "Known Constraints", "Pinned Context", "Investigation Log", "River Turns", "Decisions", "Actions", "Pattern Candidates", "Final Summary"]
};

export function t(language: RiverLanguage, key: string, params: Record<string, string> = {}): string {
  const template = COPY[language][key as TranslationKey] ?? COPY.en[key as TranslationKey] ?? key;
  return Object.entries(params).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, value), template);
}

export function getTaskThreadSections(language: RiverLanguage): string[] {
  return TASK_THREAD_SECTIONS[language];
}
```

- [ ] **Step 5: Add language default and merge behavior**

Modify `src/settings/defaults.ts`:

```ts
export const DEFAULT_SETTINGS: RiverSettings = {
  riverRoot: "River",
  language: "zh-CN",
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

Modify `src/settings/settingsStore.ts` only if needed so the existing spread preserves `language` from saved settings while defaulting to `"zh-CN"`.

- [ ] **Step 6: Run tests and commit**

Run:

```powershell
npm test -- tests/i18n.test.ts tests/settings/settingsStore.test.ts
npm run build
```

Expected: PASS.

Commit:

```powershell
git add src/i18n.ts src/types.ts src/settings/defaults.ts src/settings/settingsStore.ts tests/i18n.test.ts tests/settings/settingsStore.test.ts
git commit -m "feat: add local river i18n settings"
```

## Task 2: Add Language-Aware Markdown Sections and Bilingual Action Extraction

**Files:**
- Modify: `src/markdown/taskThreadMarkdown.ts`
- Modify: `src/services/taskThreadService.ts`
- Modify: `src/main.ts`
- Test: `tests/markdown/taskThreadMarkdown.test.ts`
- Test: `tests/services/actionSyncService.test.ts`
- Test: `tests/ui/RiverWorkspaceView.test.ts`

- [ ] **Step 1: Write failing Markdown tests**

Add to `tests/markdown/taskThreadMarkdown.test.ts`:

```ts
it("creates Chinese task thread sections when requested", () => {
  const markdown = createTaskThreadMarkdown(
    {
      title: "Shopify River Agent 可行性",
      status: "active",
      providerId: "openai",
      model: "gpt-4.1",
      created: "2026-06-06",
      updated: "2026-06-06"
    },
    "zh-CN"
  );

  expect(markdown).toContain("## 当前目标");
  expect(markdown).toContain("## 行动项");
  expect(markdown).not.toContain("## Current Goal");
});

it("extracts open actions from Chinese action sections", () => {
  const actions = extractOpenActions(["## 行动项", "", "- [ ] 跟进 API Key 配置", "- [x] 已完成", "", "## 最终总结"].join("\n"));
  expect(actions.map((action) => action.text)).toEqual(["跟进 API Key 配置"]);
});
```

Add to `tests/ui/RiverWorkspaceView.test.ts` task creation test setup so `createPluginWithVault` includes `language: "zh-CN"` by default, and add:

```ts
it("creates task thread markdown using the configured language", async () => {
  const vault = createMemoryVault();
  const plugin = createPluginWithVault(vault, { language: "zh-CN" });
  const root = createWorkspaceRoot("中文任务", "openai");

  await plugin.createTaskFromWorkspace(root);

  const content = vault.files.get("River/Threads/2026-06-06_中文任务.md");
  expect(content).toContain("## 当前目标");
  expect(content).toContain("## 行动项");
});
```

- [ ] **Step 2: Run tests and verify failure**

Run:

```powershell
npm test -- tests/markdown/taskThreadMarkdown.test.ts tests/ui/RiverWorkspaceView.test.ts
```

Expected: FAIL because `createTaskThreadMarkdown` and `TaskThreadService.createTask` do not accept language yet.

- [ ] **Step 3: Make task-thread creation language-aware**

Modify `src/markdown/taskThreadMarkdown.ts` imports:

```ts
import type { RiverLanguage, RiverTurn, TaskThreadMeta } from "../types";
import { getTaskThreadSections } from "../i18n";
```

Change `createTaskThreadMarkdown` signature:

```ts
export function createTaskThreadMarkdown(meta: TaskThreadMeta, language: RiverLanguage = "en"): string {
  const sectionBody = getTaskThreadSections(language).map((section) => `## ${section}\n`).join("\n");
  return `---\nriver:\n  type: task-thread\n  status: ${meta.status}\n  provider: ${meta.providerId}\n  model: ${meta.model}\n  created: ${meta.created}\n  updated: ${meta.updated}\n  tags:\n    - river\n---\n\n# ${meta.title}\n\n${sectionBody}`;
}
```

Keep default `"en"` to preserve existing tests and behavior for callers that do not pass a language.

- [ ] **Step 4: Support English and Chinese Actions sections**

Add helper in `src/markdown/taskThreadMarkdown.ts`:

```ts
const ACTION_SECTION_NAMES = ["Actions", "行动项"];
```

Replace `extractOpenActions` with:

```ts
export function extractOpenActions(markdown: string): OpenAction[] {
  return ACTION_SECTION_NAMES.flatMap((section) =>
    getSectionBody(markdown, section)
      .split(/\r?\n/)
      .filter((line) => /^- \[ \] .+/.test(line))
      .map((raw) => ({ raw, text: raw.replace(/^- \[ \] /, "").trim() }))
  );
}
```

- [ ] **Step 5: Pass language through task service and plugin**

Modify `src/services/taskThreadService.ts`:

```ts
import type { RiverLanguage, RiverTurn } from "../types";
```

Change method signature:

```ts
async createTask(title: string, providerId: string, model: string, date: string, language: RiverLanguage = "en"): Promise<string> {
```

Pass language:

```ts
const markdown = createTaskThreadMarkdown(
  {
    title,
    status: "active",
    providerId,
    model,
    created: date,
    updated: date
  },
  language
);
```

Modify `src/main.ts` task creation:

```ts
const path = await service.createTask(title, provider.id, provider.defaultModel, date, this.settings.language);
```

- [ ] **Step 6: Run tests and commit**

Run:

```powershell
npm test -- tests/markdown/taskThreadMarkdown.test.ts tests/services/actionSyncService.test.ts tests/ui/RiverWorkspaceView.test.ts
npm run build
```

Expected: PASS.

Commit:

```powershell
git add src/markdown/taskThreadMarkdown.ts src/services/taskThreadService.ts src/main.ts tests/markdown/taskThreadMarkdown.test.ts tests/services/actionSyncService.test.ts tests/ui/RiverWorkspaceView.test.ts
git commit -m "feat: add bilingual task thread markdown"
```

## Task 3: Add Language and Provider Configuration Settings UI

**Files:**
- Modify: `src/settings/RiverSettingTab.ts`
- Modify: `tests/mocks/obsidian.ts`
- Test: `tests/settings/RiverSettingTab.test.ts`

- [ ] **Step 1: Strengthen the Obsidian Setting mock**

Modify `tests/mocks/obsidian.ts` `Setting` class so test DOM can inspect controls:

```ts
export class Setting {
  settingEl: HTMLElement;
  nameEl: HTMLElement;
  descEl: HTMLElement;

  constructor(public containerEl: HTMLElement) {
    this.settingEl = containerEl.createDiv({ cls: "setting-item" });
    this.nameEl = this.settingEl.createDiv({ cls: "setting-item-name" });
    this.descEl = this.settingEl.createDiv({ cls: "setting-item-description" });
  }

  setName(name: string): this {
    this.nameEl.textContent = name;
    return this;
  }

  setDesc(desc: string): this {
    this.descEl.textContent = desc;
    return this;
  }

  addText(callback?: (component: { inputEl: HTMLInputElement; setValue(value: string): void; onChange(callback: (value: string) => void): void }) => void): this {
    const inputEl = document.createElement("input");
    this.settingEl.appendChild(inputEl);
    callback?.({
      inputEl,
      setValue: (value: string) => {
        inputEl.value = value;
      },
      onChange: (handler: (value: string) => void) => {
        inputEl.addEventListener("change", () => handler(inputEl.value));
      }
    });
    return this;
  }

  addDropdown(callback?: (component: { selectEl: HTMLSelectElement; addOption(value: string, display: string): void; setValue(value: string): void; onChange(callback: (value: string) => void): void }) => void): this {
    const selectEl = document.createElement("select");
    this.settingEl.appendChild(selectEl);
    callback?.({
      selectEl,
      addOption: (value: string, display: string) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = display;
        selectEl.appendChild(option);
      },
      setValue: (value: string) => {
        selectEl.value = value;
      },
      onChange: (handler: (value: string) => void) => {
        selectEl.addEventListener("change", () => handler(selectEl.value));
      }
    });
    return this;
  }

  addButton(callback?: (component: { setButtonText(value: string): void; onClick(callback: () => void): void }) => void): this {
    const buttonEl = document.createElement("button");
    this.settingEl.appendChild(buttonEl);
    callback?.({
      setButtonText: (value: string) => {
        buttonEl.textContent = value;
      },
      onClick: (handler: () => void) => {
        buttonEl.addEventListener("click", handler);
      }
    });
    return this;
  }
}
```

- [ ] **Step 2: Write failing settings UI tests**

Create `tests/settings/RiverSettingTab.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest";
import { RiverSettingTab } from "../../src/settings/RiverSettingTab";
import type LocalRiverPlugin from "../../src/main";
import type { RiverSettings } from "../../src/types";

function createPlugin(settings: RiverSettings): LocalRiverPlugin {
  return {
    app: {},
    settings,
    saveSettings: vi.fn().mockResolvedValue(undefined)
  } as unknown as LocalRiverPlugin;
}

const settings: RiverSettings = {
  riverRoot: "River",
  language: "zh-CN",
  defaultProviderId: "openai",
  excludedPaths: [],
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
      id: "gemini",
      type: "gemini",
      name: "Gemini",
      apiKey: "",
      defaultModel: "gemini-2.0-flash"
    }
  ]
};

describe("RiverSettingTab", () => {
  it("renders Chinese language and provider configuration settings", () => {
    const tab = new RiverSettingTab(createPlugin(structuredClone(settings)));
    tab.display();

    expect(tab.containerEl.textContent).toContain("界面语言");
    expect(tab.containerEl.textContent).toContain("Provider 配置");
    expect(tab.containerEl.textContent).toContain("Base URL");
    expect(tab.containerEl.textContent).toContain("API Key");
    expect(tab.containerEl.textContent).toContain("默认模型");
  });

  it("saves provider base URL, API key, and model changes", async () => {
    const plugin = createPlugin(structuredClone(settings));
    const tab = new RiverSettingTab(plugin);
    tab.display();

    const inputs = Array.from(tab.containerEl.querySelectorAll("input"));
    const baseUrlInput = inputs.find((input) => input.value === "https://api.openai.com/v1");
    const apiKeyInput = inputs.find((input) => input.getAttribute("type") === "password");
    const modelInput = inputs.find((input) => input.value === "gpt-4.1");

    expect(baseUrlInput).toBeTruthy();
    expect(apiKeyInput).toBeTruthy();
    expect(modelInput).toBeTruthy();

    baseUrlInput!.value = "https://api.example.com/v1";
    baseUrlInput!.dispatchEvent(new Event("change"));
    apiKeyInput!.value = "sk-test";
    apiKeyInput!.dispatchEvent(new Event("change"));
    modelInput!.value = "gpt-4.1-mini";
    modelInput!.dispatchEvent(new Event("change"));

    expect(plugin.settings.providers[0].baseUrl).toBe("https://api.example.com/v1");
    expect(plugin.settings.providers[0].apiKey).toBe("sk-test");
    expect(plugin.settings.providers[0].defaultModel).toBe("gpt-4.1-mini");
    expect(plugin.saveSettings).toHaveBeenCalledTimes(3);
  });
});
```

- [ ] **Step 3: Run tests and verify failure**

Run:

```powershell
npm test -- tests/settings/RiverSettingTab.test.ts
```

Expected: FAIL because settings UI does not render language/provider profile controls yet.

- [ ] **Step 4: Implement settings UI**

Modify `src/settings/RiverSettingTab.ts`:

```ts
import { PluginSettingTab, Setting } from "obsidian";
import { t } from "../i18n";
import type LocalRiverPlugin from "../main";
import type { ProviderProfile, RiverLanguage } from "../types";

export class RiverSettingTab extends PluginSettingTab {
  constructor(plugin: LocalRiverPlugin) {
    super(plugin.app, plugin);
    this.plugin = plugin;
  }

  private plugin: LocalRiverPlugin;

  display(): void {
    const { containerEl } = this;
    const language = this.plugin.settings.language;
    containerEl.empty();

    new Setting(containerEl)
      .setName(t(language, "settings.language.name"))
      .setDesc(t(language, "settings.language.desc"))
      .addDropdown((dropdown) => {
        dropdown.addOption("zh-CN", t(language, "settings.language.zh"));
        dropdown.addOption("en", t(language, "settings.language.en"));
        dropdown.setValue(this.plugin.settings.language);
        dropdown.onChange(async (value: string) => {
          this.plugin.settings.language = value as RiverLanguage;
          await this.plugin.saveSettings();
          this.display();
        });
      });

    new Setting(containerEl)
      .setName(t(language, "settings.riverFolder.name"))
      .setDesc(t(language, "settings.riverFolder.desc"))
      .addText((text) => {
        text.setValue(this.plugin.settings.riverRoot);
        text.onChange(async (value: string) => {
          this.plugin.settings.riverRoot = value.trim() || "River";
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName(t(language, "settings.defaultProvider.name"))
      .setDesc(t(language, "settings.defaultProvider.desc"))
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

    containerEl.createEl("h3", { text: t(language, "settings.providerSection.name") });
    containerEl.createDiv({ cls: "local-river-settings-help", text: t(language, "settings.providerSection.desc") });

    for (const provider of this.plugin.settings.providers) {
      this.renderProviderSettings(containerEl, provider);
    }
  }

  private renderProviderSettings(containerEl: HTMLElement, provider: ProviderProfile): void {
    const language = this.plugin.settings.language;
    containerEl.createEl("h4", { text: `${provider.name} (${provider.type})` });

    new Setting(containerEl)
      .setName(t(language, "settings.providerName.name"))
      .setDesc(t(language, "settings.providerName.desc"))
      .addText((text) => {
        text.setValue(provider.name);
        text.onChange(async (value: string) => {
          provider.name = value.trim() || provider.id;
          await this.plugin.saveSettings();
        });
      });

    if (provider.type === "openai-compatible") {
      new Setting(containerEl)
        .setName(t(language, "settings.baseUrl.name"))
        .setDesc(t(language, "settings.baseUrl.desc"))
        .addText((text) => {
          text.setValue(provider.baseUrl ?? "");
          text.onChange(async (value: string) => {
            provider.baseUrl = value.trim();
            await this.plugin.saveSettings();
          });
        });
    }

    new Setting(containerEl)
      .setName(t(language, "settings.apiKey.name"))
      .setDesc(t(language, "settings.apiKey.desc"))
      .addText((text) => {
        if ("inputEl" in text) {
          text.inputEl.type = "password";
        }
        text.setValue(provider.apiKey);
        text.onChange(async (value: string) => {
          provider.apiKey = value.trim();
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName(t(language, "settings.defaultModel.name"))
      .setDesc(t(language, "settings.defaultModel.desc"))
      .addText((text) => {
        text.setValue(provider.defaultModel);
        text.onChange(async (value: string) => {
          provider.defaultModel = value.trim();
          await this.plugin.saveSettings();
        });
      });
  }
}
```

- [ ] **Step 5: Run tests and commit**

Run:

```powershell
npm test -- tests/settings/RiverSettingTab.test.ts tests/settings/settingsStore.test.ts
npm run build
```

Expected: PASS.

Commit:

```powershell
git add src/settings/RiverSettingTab.ts tests/mocks/obsidian.ts tests/settings/RiverSettingTab.test.ts
git commit -m "feat: add provider settings ui"
```

## Task 4: Polish Workspace UI and Apply Translations

**Files:**
- Modify: `src/ui/renderers.ts`
- Modify: `src/ui/RiverWorkspaceView.ts`
- Modify: `src/main.ts`
- Modify: `styles.css`
- Test: `tests/ui/RiverWorkspaceView.test.ts`

- [ ] **Step 1: Write failing workspace rendering tests**

Update `tests/ui/RiverWorkspaceView.test.ts`:

```ts
describe("renderWorkspaceShell i18n", () => {
  it("renders Chinese workspace labels and only one New task control", () => {
    const root = document.createElement("div");
    renderWorkspaceShell(root, {
      language: "zh-CN",
      providers,
      defaultProviderId: "openai",
      riverRoot: "River"
    });

    expect(root.querySelector(".local-river-task-list")?.textContent).toContain("任务");
    expect(root.querySelector(".local-river-thread")?.textContent).toContain("当前线程");
    expect(root.querySelector(".local-river-side")?.textContent).toContain("上下文");
    expect(root.querySelectorAll(".local-river-new-task")).toHaveLength(1);
  });

  it("renders English workspace labels when selected", () => {
    const root = document.createElement("div");
    renderWorkspaceShell(root, {
      language: "en",
      providers,
      defaultProviderId: "openai",
      riverRoot: "River"
    });

    expect(root.querySelector(".local-river-task-list")?.textContent).toContain("Tasks");
    expect(root.querySelector(".local-river-thread")?.textContent).toContain("Current thread");
    expect(root.querySelector(".local-river-side")?.textContent).toContain("Context");
  });

  it("marks unfinished River controls as disabled", () => {
    const root = document.createElement("div");
    renderWorkspaceShell(root, {
      language: "zh-CN",
      providers,
      defaultProviderId: "openai",
      riverRoot: "River"
    });

    expect(root.querySelector<HTMLButtonElement>(".local-river-ask")?.disabled).toBe(true);
    expect(root.querySelector<HTMLButtonElement>(".local-river-sync-actions")?.disabled).toBe(true);
  });
});
```

- [ ] **Step 2: Run tests and verify failure**

Run:

```powershell
npm test -- tests/ui/RiverWorkspaceView.test.ts
```

Expected: FAIL because renderer does not accept `language`, still has duplicate New task, and unfinished controls are enabled.

- [ ] **Step 3: Update renderer options and markup**

Modify `src/ui/renderers.ts`:

```ts
import { t } from "../i18n";
import type { ProviderProfile, RiverLanguage } from "../types";

export interface WorkspaceShellOptions {
  language?: RiverLanguage;
  providers?: ProviderProfile[];
  defaultProviderId?: string;
  riverRoot?: string;
}

export function renderWorkspaceShell(root: HTMLElement, options: WorkspaceShellOptions = {}): void {
  const language = options.language ?? "en";
  root.empty();
  root.addClass("local-river-workspace");

  const taskList = root.createDiv({ cls: "local-river-panel local-river-task-list" });
  taskList.createDiv({ cls: "local-river-panel-title", text: t(language, "workspace.tasks") });
  const statuses = [
    ["active", "workspace.active"],
    ["waiting", "workspace.waiting"],
    ["blocked", "workspace.blocked"],
    ["closed", "workspace.closed"]
  ] as const;
  const statusList = taskList.createDiv({ cls: "local-river-status-list" });
  for (const [status, key] of statuses) {
    statusList.createDiv({ cls: `local-river-status-item local-river-status-${status}`, text: t(language, key) });
  }

  const thread = root.createDiv({ cls: "local-river-panel local-river-thread" });
  thread.createDiv({ cls: "local-river-panel-title", text: t(language, "workspace.currentThread") });
  const controls = thread.createDiv({ cls: "local-river-control-row" });
  controls.createEl("input", {
    cls: "local-river-task-title",
    attr: { placeholder: t(language, "workspace.taskTitle"), "aria-label": t(language, "workspace.taskTitle") }
  });
  const providerSelect = controls.createEl("select", { cls: "local-river-provider-select", attr: { "aria-label": t(language, "workspace.provider") } });
  for (const provider of options.providers ?? []) {
    const option = document.createElement("option");
    option.value = provider.id;
    option.textContent = `${provider.name} · ${provider.defaultModel}`;
    providerSelect.appendChild(option);
  }
  if (options.defaultProviderId) {
    providerSelect.value = options.defaultProviderId;
  }
  thread.createEl("textarea", {
    cls: "local-river-prompt",
    attr: { rows: "4", placeholder: t(language, "workspace.prompt"), "aria-label": t(language, "workspace.prompt") }
  });
  const actions = thread.createDiv({ cls: "local-river-action-row" });
  actions.createEl("button", { text: t(language, "workspace.newTask"), cls: "mod-cta local-river-new-task" });
  actions.createEl("button", { text: t(language, "workspace.askRiver"), cls: "local-river-ask", attr: { disabled: "true", title: t(language, "workspace.askRiver") } });
  actions.createEl("button", { text: t(language, "workspace.syncActions"), cls: "local-river-sync-actions", attr: { disabled: "true", title: t(language, "workspace.syncActions") } });
  thread.createDiv({ cls: "local-river-write-hint", text: t(language, "workspace.writeHint") });

  const side = root.createDiv({ cls: "local-river-panel local-river-side" });
  side.createDiv({ cls: "local-river-panel-title", text: t(language, "workspace.context") });
  side.createDiv({ cls: "local-river-context-item", text: t(language, "workspace.currentTaskThread") });
  side.createDiv({ cls: "local-river-context-item", text: t(language, "workspace.keywordRetrieval") });
  side.createDiv({ cls: "local-river-context-item", text: t(language, "workspace.decisionsAndActions") });
}
```

- [ ] **Step 4: Pass language/root from workspace view**

Modify `src/ui/RiverWorkspaceView.ts`:

```ts
renderWorkspaceShell(this.contentEl, {
  language: this.plugin.settings.language,
  providers: this.plugin.settings.providers,
  defaultProviderId: this.plugin.settings.defaultProviderId,
  riverRoot: this.plugin.settings.riverRoot
});
```

- [ ] **Step 5: Translate notices**

Modify `src/main.ts`:

```ts
import { t } from "./i18n";
```

Use `t(this.settings.language, ...)` for all notices:

```ts
new Notice(t(this.settings.language, "notice.workspaceUnavailable"));
new Notice(t(this.settings.language, "notice.workspaceOpened"));
new Notice(t(this.settings.language, "notice.vaultUnavailable"));
new Notice(t(this.settings.language, "notice.enterTaskTitle"));
new Notice(t(this.settings.language, "notice.taskCreated", { path }));
new Notice(t(this.settings.language, "notice.taskCreateFailed"));
```

- [ ] **Step 6: Polish CSS**

Replace `styles.css` with:

```css
.local-river-workspace {
  display: grid;
  grid-template-columns: minmax(160px, 220px) minmax(360px, 1fr) minmax(200px, 280px);
  gap: 10px;
  height: 100%;
  min-height: 0;
  padding: 10px;
  background: var(--background-primary);
}

.local-river-panel {
  min-width: 0;
  border: 1px solid var(--background-modifier-border);
  border-radius: 8px;
  overflow: auto;
  padding: 12px;
  background: var(--background-secondary);
}

.local-river-panel-title {
  color: var(--text-muted);
  font-size: var(--font-ui-smaller);
  font-weight: 700;
  letter-spacing: 0;
  margin-bottom: 10px;
  text-transform: uppercase;
}

.local-river-status-list,
.local-river-side {
  display: grid;
  gap: 6px;
}

.local-river-status-item,
.local-river-context-item,
.local-river-write-hint {
  border-radius: 6px;
  color: var(--text-muted);
  font-size: var(--font-ui-small);
  line-height: 1.4;
  padding: 6px 8px;
}

.local-river-status-active {
  background: var(--background-modifier-hover);
  color: var(--text-normal);
  font-weight: 600;
}

.local-river-control-row {
  display: grid;
  grid-template-columns: minmax(180px, 1fr) minmax(150px, 220px);
  gap: 8px;
  margin-bottom: 8px;
}

.local-river-task-title,
.local-river-provider-select,
.local-river-prompt {
  width: 100%;
}

.local-river-prompt {
  box-sizing: border-box;
  margin-bottom: 8px;
  min-height: 84px;
  resize: vertical;
}

.local-river-action-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}

.local-river-action-row button:disabled {
  opacity: 0.55;
}

.local-river-write-hint {
  background: var(--background-primary);
  padding-left: 0;
}

@media (max-width: 820px) {
  .local-river-workspace {
    grid-template-columns: 1fr;
  }

  .local-river-control-row {
    grid-template-columns: 1fr;
  }
}
```

- [ ] **Step 7: Run tests and commit**

Run:

```powershell
npm test -- tests/ui/RiverWorkspaceView.test.ts
npm run build
```

Expected: PASS.

Commit:

```powershell
git add src/ui/renderers.ts src/ui/RiverWorkspaceView.ts src/main.ts styles.css tests/ui/RiverWorkspaceView.test.ts
git commit -m "feat: polish river workspace ui"
```

## Task 5: Write Complete Chinese-First Usage Documentation

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Replace README with complete guide**

Replace `README.md` with:

```md
# Local River

Local River 是一个 Obsidian 插件，用来把 AI 协作围绕“具体任务/项目”沉淀成 Markdown：任务线程、排查记录、决策、行动项和 Pattern 候选都写在 Vault 里的 `River/` 文件夹下。

当前 MVP 已支持：

- 打开 Local River 工作区
- 中英文界面切换
- 配置内置 Provider
- 配置 OpenAI-compatible Base URL、API Key、默认模型
- 按任务选择 Provider
- 创建任务线程 Markdown

当前 MVP 尚未完整支持：

- 直接从 UI 调用 Ask River
- 完整同步 Actions 按钮流程
- 决策/Pattern 审批 UI
- Embedding 检索

## 安装到 Obsidian

在插件项目目录运行：

```powershell
npm install
npm run build
```

把这些文件复制到你的开发 Vault：

```text
<development-vault>/.obsidian/plugins/local-river/
```

需要复制：

```text
manifest.json
main.js
styles.css
```

然后在 Obsidian 中：

1. 打开对应 Vault。
2. 进入 `设置 -> Community plugins`。
3. 关闭 Restricted mode（如果 Obsidian 要求）。
4. 启用 `Local River`。

建议先用单独的开发 Vault 测试，不要直接在重要 Vault 里试新版本。

## 语言切换

1. 打开 `设置 -> Local River`。
2. 找到 `界面语言 / Language`。
3. 选择 `中文` 或 `English`。

语言会影响：

- Local River 设置页
- Local River 工作区
- Notice 提示
- 新建任务线程的 Markdown 区块标题

已有任务文件不会自动迁移标题语言。

## 配置 OpenAI-Compatible API

1. 打开 `设置 -> Local River`。
2. 在 `Provider 配置` 中找到 `OpenAI`。
3. 设置 `Base URL`。
   - 官方 OpenAI: `https://api.openai.com/v1`
   - 其他兼容服务：填写服务商提供的 `/v1` 地址
4. 在 `API Key` 中填写你的 key。
5. 在 `默认模型` 中填写模型名，例如 `gpt-4.1`。
6. 在 `默认 Provider` 中选择 `OpenAI`，或在工作区创建任务时单独选择。

API Key 会保存在 Obsidian 插件数据中，不会写入 `River/` Markdown 文件。

注意：当前 MVP 创建任务不会调用远程模型。只有后续 Ask River UI 完整接入后，才会使用这些远程 API 配置发起模型请求。

## 创建任务线程

1. 点击左侧 Ribbon 的 Local River 图标，或在命令面板执行 `Open task workspace`。
2. 在 `当前线程` 面板输入任务标题。
3. 选择本任务使用的 Provider。
4. 点击 `新建任务`。

插件会创建：

```text
River/Threads/<date>_<slug>.md
```

例如：

```text
River/Threads/2026-06-06_shopify-river-agent-可行性.md
```

中文模式下，新任务会包含：

```text
## 当前目标
## 背景
## 已知约束
## 固定上下文
## 排查记录
## River 回合
## 决策
## 行动项
## Pattern 候选
## 最终总结
```

## 建议工作流

1. 每个具体项目或排查目标创建一个任务线程。
2. 在 `当前目标` 写清楚这次任务要解决什么。
3. 在 `背景` 粘贴必要上下文。
4. 在 `排查记录` 持续记录观察、命令输出、链接和中间结论。
5. 在 `决策` 写下已经确认的选择。
6. 在 `行动项` 用 Markdown checkbox 写待办：

```md
- [ ] 配置 OpenAI API Key
- [ ] 验证开发 Vault 中的任务创建
```

## 隐私说明

Local River 不会把整个 Vault 自动发送给模型 Provider。设计目标是只把当前任务线程和检索到的片段作为上下文。

当前 MVP 的任务创建不会调用模型 API。Provider API Key 保存在 Obsidian 插件数据里，不写入任务线程 Markdown。

默认检索排除路径包含常见敏感目录，例如 `Private`、`Diary`、`Finance`、`.obsidian`。更完整的敏感路径管理会在后续 UI 中增强。

## 开发命令

```powershell
npm test
npm run lint
npm run build
```

## Troubleshooting

### 工作区打不开

确认插件已启用，然后用命令面板执行：

```text
Open task workspace
```

### 找不到生成的任务

默认路径是：

```text
River/Threads/
```

如果你改过 `River 文件夹` 设置，请去对应文件夹下找。

### OpenAI API Key 配好了但没有模型回复

这是当前 MVP 的预期边界。任务创建只写 Markdown，不调用模型。Ask River 的完整 UI 调用会在后续版本实现。
```

- [ ] **Step 2: Run verification and commit**

Run:

```powershell
npm test
npm run build
git status --short
```

Expected: tests/build pass; only README modified for this task.

Commit:

```powershell
git add README.md
git commit -m "docs: add chinese local river usage guide"
```

## Task 6: Final Verification and Manual Obsidian Smoke Path

**Files:**
- No source files unless a defect is found.

- [ ] **Step 1: Run full verification**

Run:

```powershell
npm test
npm run lint
npm run build
git diff --check
git status --short
```

Expected:

```text
All tests pass
lint exits 0
build exits 0
git diff --check exits 0
git status --short is clean except ignored main.js
```

- [ ] **Step 2: Install into a development Vault**

Use a development Vault, not the user's important Vault:

```powershell
$plugin = "<development-vault>\\.obsidian\\plugins\\local-river"
New-Item -ItemType Directory -Force $plugin
Copy-Item manifest.json, main.js, styles.css -Destination $plugin -Force
```

- [ ] **Step 3: Manual UI smoke test**

In Obsidian:

1. Reload Obsidian.
2. Enable Local River.
3. Open `设置 -> Local River`.
4. Confirm language setting exists.
5. Switch to `中文`.
6. Confirm Provider settings include OpenAI Base URL, API Key, and default model.
7. Open command palette and run `Open task workspace`.
8. Confirm workspace labels are Chinese.
9. Create a task titled `Smoke test task`.
10. Confirm file exists under `River/Threads/<date>_smoke-test-task.md`.
11. Confirm the file contains `## 当前目标` and `## 行动项`.

- [ ] **Step 4: Commit smoke-test fixes or record no source changes**

If source changes were needed:

```powershell
npm test
npm run build
git add src tests README.md styles.css
git commit -m "fix: pass local river i18n smoke test"
```

If no source changes were needed:

```powershell
git status --short
```

Expected: clean working tree except ignored generated files.

## Self-Review Checklist

- Spec coverage:
  - Language setting: Task 1 and Task 3.
  - Translation helper: Task 1.
  - Chinese/English workspace UI: Task 4.
  - Chinese task-thread headings: Task 2.
  - English backward compatibility: Task 2.
  - Chinese action extraction: Task 2.
  - Provider/API key settings: Task 3.
  - OpenAI-compatible usage docs: Task 5.
  - Obsidian-native UI polish: Task 4.
  - Full verification/manual smoke: Task 6.
- No database introduced.
- API keys remain in plugin settings data, not River Markdown.
- Ask River remains explicitly out of scope for complete UI execution.
- Existing tests continue to pass.
- Generated `main.js` remains ignored.
