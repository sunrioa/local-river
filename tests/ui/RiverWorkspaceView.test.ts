import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Notice, type Vault } from "obsidian";
import { VIEW_TYPE_RIVER_WORKSPACE } from "../../src/constants";
import LocalRiverPlugin from "../../src/main";
import { RiverWorkspaceView } from "../../src/ui/RiverWorkspaceView";
import { renderWorkspaceShell } from "../../src/ui/renderers";
import type { ProviderProfile, RiverSettings } from "../../src/types";

vi.mock("obsidian", async (importOriginal) => {
  const actual = await importOriginal<typeof import("obsidian")>();
  return {
    ...actual,
    Notice: vi.fn()
  };
});

const providers: ProviderProfile[] = [
  { id: "openai", type: "openai-compatible", name: "OpenAI", apiKey: "", defaultModel: "gpt-4.1" },
  { id: "gemini", type: "gemini", name: "Gemini", apiKey: "", defaultModel: "gemini-2.0-flash" }
];

function createWorkspaceRoot(title: string, providerId?: string): HTMLElement {
  const root = document.createElement("div");
  renderWorkspaceShell(root, { providers, defaultProviderId: "openai" });
  const titleInput = root.querySelector<HTMLInputElement>(".local-river-task-title");
  if (titleInput) {
    titleInput.value = title;
  }
  const providerSelect = root.querySelector<HTMLSelectElement>(".local-river-provider-select");
  if (providerSelect && providerId !== undefined) {
    providerSelect.value = providerId;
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

function createMemoryVault(): Vault & { files: Map<string, string>; folders: Set<string> } {
  const files = new Map<string, string>();
  const folders = new Set<string>();
  const vault = {
    files,
    folders,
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
      Array.from(files.keys()).map((path) => ({ path, basename: path.split("/").pop() ?? path, extension: "md" }))
  };
  return vault as never;
}

beforeEach(() => {
  vi.mocked(Notice).mockClear();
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

    expect(root.querySelector(".local-river-task-list")?.textContent).toContain("Tasks");
    expect(root.querySelector(".local-river-thread")?.textContent).toContain("Current thread");
    expect(root.querySelector(".local-river-side")?.textContent).toContain("Context");
  });

  it("gives the prompt textarea an accessible name", () => {
    const root = document.createElement("div");
    renderWorkspaceShell(root);

    expect(root.querySelector(".local-river-prompt")?.getAttribute("aria-label")).toBe("Ask River about this task");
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
    expect(root.querySelector(".local-river-sync-actions")).toBeTruthy();
  });
});

describe("RiverWorkspaceView", () => {
  it("renders the workspace shell on open", async () => {
    const plugin = {
      settings: { providers: [], defaultProviderId: "openai" },
      createTaskFromWorkspace: vi.fn().mockResolvedValue(undefined)
    };
    const view = new RiverWorkspaceView({ setViewState: vi.fn() } as never, plugin as never);

    await view.onOpen();

    expect(view.contentEl.querySelector(".local-river-task-list")?.textContent).toContain("Tasks");
    expect(view.contentEl.querySelector(".local-river-thread")?.textContent).toContain("Current thread");
    expect(view.contentEl.querySelector(".local-river-side")?.textContent).toContain("Context");
  });

  it("delegates new task clicks to the plugin workspace creator", async () => {
    const plugin = {
      settings: { providers: [], defaultProviderId: "openai" },
      createTaskFromWorkspace: vi.fn().mockResolvedValue(undefined)
    };
    const view = new RiverWorkspaceView({ setViewState: vi.fn() } as never, plugin as never);

    await view.onOpen();
    view.contentEl.querySelector<HTMLButtonElement>(".local-river-new-task")?.click();

    expect(plugin.createTaskFromWorkspace).toHaveBeenCalledWith(view.contentEl);
  });
});

describe("LocalRiverPlugin.activateView", () => {
  it("creates or reuses a right leaf and reveals the River workspace", async () => {
    const leaf = { setViewState: vi.fn().mockResolvedValue(undefined) };
    const getRightLeaf = vi.fn(() => leaf);
    const revealLeaf = vi.fn();
    const plugin = new LocalRiverPlugin({} as never, {} as never);
    Object.defineProperty(plugin, "app", {
      value: { workspace: { getRightLeaf, revealLeaf } }
    });

    await plugin.activateView();

    expect(getRightLeaf).toHaveBeenCalledWith(true);
    expect(leaf.setViewState).toHaveBeenCalledWith({ type: VIEW_TYPE_RIVER_WORKSPACE, active: true });
    expect(revealLeaf).toHaveBeenCalledWith(leaf);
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
    expect(vault.files.get(path)).toContain("# Review river workspace");
    expect(vault.files.get(path)).toContain("provider: gemini");
    expect(vault.files.get(path)).toContain("model: gemini-2.0-flash");
    expect(Notice).toHaveBeenLastCalledWith(`Created River task: ${path}`);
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
    expect(failureNotice).toBe("Could not create River task. Check your River settings and vault permissions.");
    expect(failureNotice).not.toContain("sensitive diagnostic details");
  });
});
