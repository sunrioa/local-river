import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Notice, type Vault } from "obsidian";
import { VIEW_TYPE_RIVER_WORKSPACE } from "../../src/constants";
import LocalRiverPlugin from "../../src/main";
import { RiverWorkspaceView } from "../../src/ui/RiverWorkspaceView";
import { renderWorkspaceShell } from "../../src/ui/renderers";
import type { ProviderProfile, RiverSettings } from "../../src/types";
import type { ProviderRequest } from "../../src/providers/types";

const providerComplete = vi.hoisted(() => vi.fn());

vi.mock("obsidian", async (importOriginal) => {
  const actual = await importOriginal<typeof import("obsidian")>();
  return {
    ...actual,
    Notice: vi.fn()
  };
});

vi.mock("../../src/providers/providerRegistry", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/providers/providerRegistry")>();
  return {
    ...actual,
    buildProvider: vi.fn((profile: ProviderProfile) => ({
      id: profile.id,
      profile,
      complete: providerComplete
    }))
  };
});

const providers: ProviderProfile[] = [
  { id: "openai", type: "openai-compatible", name: "OpenAI", apiKey: "", defaultModel: "gpt-4.1" },
  { id: "gemini", type: "gemini", name: "Gemini", apiKey: "", defaultModel: "gemini-2.0-flash" }
];

function createWorkspaceRoot(title: string, providerId?: string, prompt?: string): HTMLElement {
  const root = document.createElement("div");
  renderWorkspaceShell(root, { language: "zh-CN", providers, defaultProviderId: "openai", riverRoot: "River" });
  const titleInput = root.querySelector<HTMLInputElement>(".local-river-task-title");
  if (titleInput) {
    titleInput.value = title;
  }
  const providerSelect = root.querySelector<HTMLSelectElement>(".local-river-provider-select");
  if (providerSelect && providerId !== undefined) {
    providerSelect.value = providerId;
  }
  const promptInput = root.querySelector<HTMLTextAreaElement>(".local-river-prompt");
  if (promptInput && prompt !== undefined) {
    promptInput.value = prompt;
  }
  return root;
}

function createPluginWithVault(vault: Vault, settings: Partial<RiverSettings> = {}): LocalRiverPlugin {
  const plugin = new LocalRiverPlugin({} as never, {} as never);
  plugin.settings = {
    riverRoot: "River",
    language: "zh-CN",
    defaultProviderId: "openai",
    excludedPaths: [],
    keywordResultLimit: 12,
    providers,
    ...settings
  };
  Object.defineProperty(plugin, "app", {
    value: { vault, workspace: { getRightLeaf: vi.fn(), revealLeaf: vi.fn() } }
  });
  return plugin;
}

type VaultEventName = "create" | "modify" | "delete";

function createMemoryVault(): Vault & {
  files: Map<string, string>;
  folders: Set<string>;
  emit(name: VaultEventName, path: string): void;
  listeners: Map<string, Array<(file: { path: string }) => void>>;
} {
  const files = new Map<string, string>();
  const folders = new Set<string>();
  const listeners = new Map<string, Array<(file: { path: string }) => void>>();
  const vault = {
    files,
    folders,
    listeners,
    getAbstractFileByPath: (path: string) => {
      if (files.has(path)) {
        return { path, basename: path.split("/").pop() ?? path, extension: "md" };
      }
      if (folders.has(path)) {
        return { path };
      }
      return null;
    },
    createFolder: async (path: string): Promise<void> => {
      folders.add(path);
    },
    create: async (path: string, content: string): Promise<unknown> => {
      files.set(path, content);
      return { path, basename: path.split("/").pop() ?? path, extension: "md" } as never;
    },
    read: async (file: { path: string }): Promise<string> => files.get(file.path) ?? "",
    process: async (file: { path: string }, update: (content: string) => string): Promise<string> => {
      const updated = update(files.get(file.path) ?? "");
      files.set(file.path, updated);
      return updated;
    },
    getMarkdownFiles: () =>
      Array.from(files.keys()).map((path) => ({ path, basename: path.split("/").pop() ?? path, extension: "md" })),
    on: (name: VaultEventName, callback: (file: { path: string }) => void): unknown => {
      listeners.set(name, [...(listeners.get(name) ?? []), callback]);
      return { name, callback };
    },
    emit: (name: VaultEventName, path: string): void => {
      for (const callback of listeners.get(name) ?? []) {
        callback({ path });
      }
    }
  };
  return vault as never;
}

async function flushPromises(): Promise<void> {
  for (let index = 0; index < 10; index += 1) {
    await Promise.resolve();
  }
}

beforeEach(() => {
  vi.mocked(Notice).mockClear();
  providerComplete.mockReset();
  providerComplete.mockResolvedValue({ text: "River response." });
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-06T12:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("renderWorkspaceShell", () => {
  it("renders task list, thread, and side panels", () => {
    const root = document.createElement("div");
    renderWorkspaceShell(root);

    expect(root.classList.contains("local-river-workspace")).toBe(true);
    expect(root.querySelector(".local-river-task-list")?.textContent).toContain("任务");
    expect(root.querySelector(".local-river-thread")?.textContent).toContain("当前线程");
    expect(root.querySelector(".local-river-side")?.textContent).toContain("上下文");
  });

  it("gives the prompt textarea an accessible name", () => {
    const root = document.createElement("div");
    renderWorkspaceShell(root);

    expect(root.querySelector(".local-river-prompt")?.getAttribute("aria-label")).toBe("围绕当前任务继续排查...");
  });

  it("renders controls for provider selection and action sync", () => {
    const root = document.createElement("div");
    renderWorkspaceShell(root, {
      providers: [
        { id: "openai", type: "openai-compatible", name: "OpenAI", apiKey: "", defaultModel: "gpt-4.1" },
        { id: "gemini", type: "gemini", name: "Gemini", apiKey: "", defaultModel: "gemini-2.0-flash" }
      ],
      defaultProviderId: "gemini"
    });

    expect(root.querySelector(".local-river-provider-select")).toBeTruthy();
    expect(root.querySelector<HTMLSelectElement>(".local-river-provider-select")?.value).toBe("gemini");
    expect(root.querySelector(".local-river-preview-context")).toBeTruthy();
    expect(root.querySelector(".local-river-sync-actions")).toBeTruthy();
  });
});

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

  it("enables Ask River while keeping unfinished manual action sync disabled", () => {
    const root = document.createElement("div");
    renderWorkspaceShell(root, {
      language: "zh-CN",
      providers,
      defaultProviderId: "openai",
      riverRoot: "River"
    });

    expect(root.querySelector<HTMLButtonElement>(".local-river-ask")?.disabled).toBe(false);
    expect(root.querySelector<HTMLButtonElement>(".local-river-preview-context")?.disabled).toBe(false);
    expect(root.querySelector<HTMLButtonElement>(".local-river-sync-actions")?.disabled).toBe(true);
  });

  it("renders an empty context preview container", () => {
    const root = document.createElement("div");
    renderWorkspaceShell(root, {
      language: "zh-CN",
      providers,
      defaultProviderId: "openai",
      riverRoot: "River"
    });

    expect(root.querySelector(".local-river-context-preview")?.textContent).toContain("尚未生成上下文预览");
  });

  it("shows provider names with their default models and a Markdown source hint", () => {
    const root = document.createElement("div");
    renderWorkspaceShell(root, {
      language: "en",
      providers,
      defaultProviderId: "openai",
      riverRoot: "River"
    });

    expect(root.querySelector(".local-river-provider-select")?.textContent).toContain("OpenAI");
    expect(root.querySelector(".local-river-provider-select")?.textContent).toContain("gpt-4.1");
    expect(root.querySelector(".local-river-write-hint")?.textContent).toContain("River/Threads");
    expect(root.querySelector(".local-river-write-hint")?.textContent).toContain("Markdown");
  });
});

describe("RiverWorkspaceView", () => {
  it("renders the workspace shell on open", async () => {
    const plugin = {
      settings: { language: "en", providers: [], defaultProviderId: "openai", riverRoot: "River" },
      createTaskFromWorkspace: vi.fn().mockResolvedValue(undefined),
      askRiverFromWorkspace: vi.fn().mockResolvedValue(undefined)
    };
    const view = new RiverWorkspaceView({ setViewState: vi.fn() } as never, plugin as never);

    await view.onOpen();

    expect(view.contentEl.querySelector(".local-river-task-list")?.textContent).toContain("Tasks");
    expect(view.contentEl.querySelector(".local-river-thread")?.textContent).toContain("Current thread");
    expect(view.contentEl.querySelector(".local-river-side")?.textContent).toContain("Context");
  });

  it("delegates new task clicks to the plugin workspace creator", async () => {
    const plugin = {
      settings: { language: "en", providers: [], defaultProviderId: "openai", riverRoot: "River" },
      createTaskFromWorkspace: vi.fn().mockResolvedValue(undefined),
      askRiverFromWorkspace: vi.fn().mockResolvedValue(undefined)
    };
    const view = new RiverWorkspaceView({ setViewState: vi.fn() } as never, plugin as never);

    await view.onOpen();
    view.contentEl.querySelector<HTMLButtonElement>(".local-river-new-task")?.click();

    expect(plugin.createTaskFromWorkspace).toHaveBeenCalledWith(view.contentEl);
  });

  it("delegates Ask River clicks to the plugin workspace runner", async () => {
    const plugin = {
      settings: { language: "en", providers: [], defaultProviderId: "openai", riverRoot: "River" },
      createTaskFromWorkspace: vi.fn().mockResolvedValue(undefined),
      askRiverFromWorkspace: vi.fn().mockResolvedValue(undefined)
    };
    const view = new RiverWorkspaceView({ setViewState: vi.fn() } as never, plugin as never);

    await view.onOpen();
    view.contentEl.querySelector<HTMLButtonElement>(".local-river-ask")?.click();

    expect(plugin.askRiverFromWorkspace).toHaveBeenCalledWith(view.contentEl);
  });

  it("delegates context preview clicks to the plugin workspace previewer", async () => {
    const plugin = {
      settings: { language: "en", providers: [], defaultProviderId: "openai", riverRoot: "River" },
      createTaskFromWorkspace: vi.fn().mockResolvedValue(undefined),
      askRiverFromWorkspace: vi.fn().mockResolvedValue(undefined),
      previewContextFromWorkspace: vi.fn().mockResolvedValue(undefined)
    };
    const view = new RiverWorkspaceView({ setViewState: vi.fn() } as never, plugin as never);

    await view.onOpen();
    view.contentEl.querySelector<HTMLButtonElement>(".local-river-preview-context")?.click();

    expect(plugin.previewContextFromWorkspace).toHaveBeenCalledWith(view.contentEl);
  });
});

describe("LocalRiverPlugin.activateView", () => {
  it("creates or reuses a right leaf and reveals the River workspace", async () => {
    const leaf = { setViewState: vi.fn().mockResolvedValue(undefined) };
    const getRightLeaf = vi.fn(() => leaf);
    const revealLeaf = vi.fn();
    const plugin = new LocalRiverPlugin({} as never, {} as never);
    plugin.settings = {
      riverRoot: "River",
      language: "en",
      defaultProviderId: "openai",
      excludedPaths: [],
      keywordResultLimit: 12,
      providers
    };
    Object.defineProperty(plugin, "app", {
      value: { workspace: { getRightLeaf, revealLeaf } }
    });

    await plugin.activateView();

    expect(getRightLeaf).toHaveBeenCalledWith(true);
    expect(leaf.setViewState).toHaveBeenCalledWith({ type: VIEW_TYPE_RIVER_WORKSPACE, active: true });
    expect(revealLeaf).toHaveBeenCalledWith(leaf);
  });
});

describe("LocalRiverPlugin action sync events", () => {
  it("refreshes open actions from thread vault events and ignores the action index itself", async () => {
    const vault = createMemoryVault();
    const plugin = createPluginWithVault(vault);

    await plugin.onload();

    expect(vault.listeners.get("create")).toHaveLength(1);
    expect(vault.listeners.get("modify")).toHaveLength(1);
    expect(vault.listeners.get("delete")).toHaveLength(1);

    const threadPath = "River/Threads/2026-06-06_event-task.md";
    vault.files.set(threadPath, "# Event task\n\n## 行动项\n\n- [ ] First action\n");
    vault.emit("create", threadPath);
    await flushPromises();

    expect(vault.files.get("River/Actions/open.md")).toContain("- [ ] First action");

    vault.files.set(threadPath, "# Event task\n\n## 行动项\n\n- [ ] Updated action\n");
    vault.emit("modify", threadPath);
    await flushPromises();

    expect(vault.files.get("River/Actions/open.md")).toContain("- [ ] Updated action");
    expect(vault.files.get("River/Actions/open.md")).not.toContain("First action");

    vault.files.set("River/Actions/open.md", "sentinel");
    vault.emit("modify", "River/Actions/open.md");
    await flushPromises();

    expect(vault.files.get("River/Actions/open.md")).toBe("sentinel");

    vault.files.delete(threadPath);
    vault.emit("delete", threadPath);
    await flushPromises();

    expect(vault.files.get("River/Actions/open.md")).toBe("# 未完成行动项\n\n没有未完成行动项。\n");
  });
});

describe("LocalRiverPlugin.createTaskFromWorkspace", () => {
  it("creates a task thread using the entered title and selected provider", async () => {
    const vault = createMemoryVault();
    const plugin = createPluginWithVault(vault);
    const root = createWorkspaceRoot("Review river workspace", "gemini");

    await plugin.createTaskFromWorkspace(root);

    const path = "River/Threads/2026-06-06_review-river-workspace.md";
    expect(vault.folders.has("River")).toBe(true);
    expect(vault.folders.has("River/Threads")).toBe(true);
    expect(vault.folders.has("River/Actions")).toBe(true);
    expect(vault.files.get(path)).toContain("# Review river workspace");
    expect(vault.files.get(path)).toContain("provider: gemini");
    expect(vault.files.get(path)).toContain("model: gemini-2.0-flash");
    expect(vault.files.get("River/Actions/open.md")).toBe("# 未完成行动项\n\n没有未完成行动项。\n");
    expect(Notice).toHaveBeenLastCalledWith(`已创建 River 任务：${path}`);
  });

  it("creates task thread markdown using the configured language", async () => {
    const vault = createMemoryVault();
    const plugin = createPluginWithVault(vault, { language: "zh-CN" });
    const root = createWorkspaceRoot("中文任务", "openai");

    await plugin.createTaskFromWorkspace(root);

    const content = vault.files.get("River/Threads/2026-06-06_中文任务.md");
    expect(content).toContain("## 当前目标");
    expect(content).toContain("## 行动项");
  });

  it("falls back to the default provider when provider selection is missing", async () => {
    const vault = createMemoryVault();
    const plugin = createPluginWithVault(vault);
    const root = createWorkspaceRoot("Default provider task", "gemini");
    root.querySelector(".local-river-provider-select")?.remove();

    await plugin.createTaskFromWorkspace(root);

    const content = vault.files.get("River/Threads/2026-06-06_default-provider-task.md");
    expect(content).toContain("provider: openai");
    expect(content).toContain("model: gpt-4.1");
  });

  it("falls back to the default provider when provider selection is empty", async () => {
    const vault = createMemoryVault();
    const plugin = createPluginWithVault(vault);
    const root = createWorkspaceRoot("Empty provider task", "gemini");
    const providerSelect = root.querySelector<HTMLSelectElement>(".local-river-provider-select");
    if (providerSelect) {
      providerSelect.value = "";
    }

    await plugin.createTaskFromWorkspace(root);

    const content = vault.files.get("River/Threads/2026-06-06_empty-provider-task.md");
    expect(content).toContain("provider: openai");
    expect(content).toContain("model: gpt-4.1");
  });

  it("falls back to the default provider when provider selection is invalid", async () => {
    const vault = createMemoryVault();
    const plugin = createPluginWithVault(vault);
    const root = createWorkspaceRoot("Invalid provider task", "gemini");
    const providerSelect = root.querySelector<HTMLSelectElement>(".local-river-provider-select");
    if (providerSelect) {
      const invalidOption = document.createElement("option");
      invalidOption.value = "missing";
      invalidOption.textContent = "Missing";
      providerSelect.appendChild(invalidOption);
      providerSelect.value = "missing";
    }

    await plugin.createTaskFromWorkspace(root);

    const content = vault.files.get("River/Threads/2026-06-06_invalid-provider-task.md");
    expect(content).toContain("provider: openai");
    expect(content).toContain("model: gpt-4.1");
  });

  it("shows a bounded notice instead of throwing when task creation fails", async () => {
    const vault = createMemoryVault();
    vault.create = vi.fn().mockRejectedValue(new Error("internal vault failure with sensitive diagnostic details"));
    const plugin = createPluginWithVault(vault);
    const root = createWorkspaceRoot("Failure task", "openai");

    await expect(plugin.createTaskFromWorkspace(root)).resolves.toBeUndefined();

    const failureNotice = vi.mocked(Notice).mock.calls.at(-1)?.[0];
    expect(failureNotice).toBe("无法创建 River 任务，请检查 River 设置和 Vault 权限。");
    expect(failureNotice).not.toContain("sensitive diagnostic details");
  });

  it("shows English notices when English is configured", async () => {
    const vault = createMemoryVault();
    const plugin = createPluginWithVault(vault, { language: "en" });
    const root = createWorkspaceRoot("English notice task", "openai");

    await plugin.createTaskFromWorkspace(root);

    const path = "River/Threads/2026-06-06_english-notice-task.md";
    expect(vault.files.get("River/Actions/open.md")).toBe("# Open Actions\n\nNo open actions.\n");
    expect(Notice).toHaveBeenLastCalledWith(`Created River task: ${path}`);
  });
});

describe("LocalRiverPlugin.askRiverFromWorkspace", () => {
  const configuredProviders: ProviderProfile[] = [
    { id: "openai", type: "openai-compatible", name: "OpenAI", apiKey: "test-key", defaultModel: "gpt-4.1" },
    { id: "gemini", type: "gemini", name: "Gemini", apiKey: "gemini-key", defaultModel: "gemini-2.0-flash" }
  ];

  it("shows a bounded notice when the prompt is empty", async () => {
    const vault = createMemoryVault();
    const plugin = createPluginWithVault(vault, { providers: configuredProviders });
    const root = createWorkspaceRoot("Task", "openai", "   ");

    await plugin.askRiverFromWorkspace(root);

    expect(providerComplete).not.toHaveBeenCalled();
    expect(Notice).toHaveBeenLastCalledWith("请先输入要询问 River 的问题");
  });

  it("shows a bounded notice when the selected provider has no API key", async () => {
    const vault = createMemoryVault();
    const plugin = createPluginWithVault(vault);
    const root = createWorkspaceRoot("Task", "openai", "继续排查");

    await plugin.askRiverFromWorkspace(root);

    expect(providerComplete).not.toHaveBeenCalled();
    expect(Notice).toHaveBeenLastCalledWith("请先配置所选 Provider 的 API Key");
  });

  it("asks River against an existing task thread, retrieved Vault sources, and appends the response", async () => {
    let capturedRequest: ProviderRequest | undefined;
    providerComplete.mockImplementationOnce(async (request: ProviderRequest) => {
      capturedRequest = request;
      return { text: "总结：Shopify River 适合沉淀公开排查线程。" };
    });
    const vault = createMemoryVault();
    vault.files.set(
      "River/Threads/2026-06-06_shopify-river-agent-可行性.md",
      "# shopify-river-agent-可行性\n\n## 当前目标\n\n评估 River Agent。\n\n## River 回合\n\n## 行动项\n\n- [ ] 跟进 Provider 配置\n"
    );
    vault.files.set("LLMWiki/Douyin/2026/shopify.md", "# Shopify River\n\nRiver 要围绕公开频道和任务沉淀。");
    const plugin = createPluginWithVault(vault, { providers: configuredProviders, keywordResultLimit: 4 });
    const root = createWorkspaceRoot("shopify-river-agent-可行性", "openai", "查看我的全部 Obsidian，给我总结 Shopify River");

    await plugin.askRiverFromWorkspace(root);

    const thread = vault.files.get("River/Threads/2026-06-06_shopify-river-agent-可行性.md") ?? "";
    expect(capturedRequest?.model).toBe("gpt-4.1");
    expect(capturedRequest?.sources.map((source) => source.path)).toEqual(["LLMWiki/Douyin/2026/shopify.md"]);
    expect(thread).toContain("## River 回合\n\n### 2026-06-06T12:00:00.000Z");
    expect(thread).toContain("- 提供商: openai");
    expect(thread).toContain("> 查看我的全部 Obsidian，给我总结 Shopify River");
    expect(thread).toContain("> 总结：Shopify River 适合沉淀公开排查线程。");
    expect(thread).toContain("[[LLMWiki/Douyin/2026/shopify.md|Shopify River]]");
    expect(vault.files.get("River/Actions/open.md")).toContain("- [ ] 跟进 Provider 配置");
    expect(root.querySelector(".local-river-context-preview")?.textContent).toContain("Shopify River");
    expect(Notice).toHaveBeenLastCalledWith("River 已回复：River/Threads/2026-06-06_shopify-river-agent-可行性.md");
  });

  it("creates a task thread before asking River when no matching thread exists", async () => {
    providerComplete.mockResolvedValueOnce({ text: "新任务已建立上下文。" });
    const vault = createMemoryVault();
    const plugin = createPluginWithVault(vault, { providers: configuredProviders });
    const root = createWorkspaceRoot("New Ask Task", "openai", "先建立任务再回答");

    await plugin.askRiverFromWorkspace(root);

    const path = "River/Threads/2026-06-06_new-ask-task.md";
    const thread = vault.files.get(path) ?? "";
    expect(thread).toContain("# New Ask Task");
    expect(thread).toContain("## River 回合\n\n### 2026-06-06T12:00:00.000Z");
    expect(thread).toContain("> 新任务已建立上下文。");
    expect(vault.files.get("River/Actions/open.md")).toBe("# 未完成行动项\n\n没有未完成行动项。\n");
    expect(Notice).toHaveBeenLastCalledWith(`River 已回复：${path}`);
  });

  it("preserves an existing English task thread language when appending a River turn", async () => {
    providerComplete.mockResolvedValueOnce({ text: "Keep the English thread format." });
    const vault = createMemoryVault();
    vault.files.set(
      "River/Threads/2026-06-06_english-task.md",
      "# English Task\n\n## Current Goal\n\nContinue.\n\n## River Turns\n\n## Actions\n"
    );
    const plugin = createPluginWithVault(vault, { language: "zh-CN", providers: configuredProviders });
    const root = createWorkspaceRoot("English Task", "openai", "Continue in English thread");

    await plugin.askRiverFromWorkspace(root);

    const thread = vault.files.get("River/Threads/2026-06-06_english-task.md") ?? "";
    expect(thread).toContain("- Provider: openai");
    expect(thread).toContain("#### Prompt");
    expect(thread).toContain("> Keep the English thread format.");
    expect(thread).not.toContain("- 提供商: openai");
  });
});

describe("LocalRiverPlugin.previewContextFromWorkspace", () => {
  const configuredProviders: ProviderProfile[] = [
    { id: "openai", type: "openai-compatible", name: "OpenAI", apiKey: "test-key", defaultModel: "gpt-4.1" }
  ];

  it("renders project context, memory, decisions, skills, and keyword sources without calling a provider", async () => {
    const vault = createMemoryVault();
    vault.files.set(
      "River/Threads/2026-06-06_provider-routing.md",
      "# Provider routing\n\n## 当前目标\n\n选择每个任务的 Provider。\n"
    );
    vault.files.set("RIVER.md", "# River Project\n\nUse task-visible context.");
    vault.files.set("RIVER_MEMORY.md", "# Memory\n\n- Provider selection is per task\n");
    vault.files.set(
      "RIVER_DECISIONS.md",
      [
        "# Decisions",
        "",
        "## Provider selection",
        "- status: accepted",
        "- decision: Select provider per task thread",
        "- reason: Different tasks need different models"
      ].join("\n")
    );
    vault.files.set(
      "RIVER_SKILLS/review-codex.md",
      ["---", "name: Review Codex Work", "description: Review AI coding sessions", "triggers: codex, review", "---", "", "Check tests and decisions."].join("\n")
    );
    vault.files.set("Docs/provider-routing.md", "# Provider Routing\n\nProvider routing should cite source paths.");
    const plugin = createPluginWithVault(vault, { providers: configuredProviders, keywordResultLimit: 3 });
    const root = createWorkspaceRoot("Provider routing", "openai", "provider routing source paths");

    await plugin.previewContextFromWorkspace(root);

    const previewText = root.querySelector(".local-river-context-preview")?.textContent ?? "";
    expect(previewText).toContain("选择每个任务的 Provider");
    expect(previewText).toContain("RIVER.md");
    expect(previewText).toContain("Provider selection is per task");
    expect(previewText).toContain("Select provider per task thread");
    expect(previewText).toContain("Review Codex Work");
    expect(previewText).toContain("Docs/provider-routing.md");
    expect(providerComplete).not.toHaveBeenCalled();
    expect(Notice).toHaveBeenLastCalledWith("上下文预览已更新");
  });
});
