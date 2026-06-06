import { describe, expect, it, vi } from "vitest";
import { VIEW_TYPE_RIVER_WORKSPACE } from "../../src/constants";
import LocalRiverPlugin from "../../src/main";
import { RiverWorkspaceView } from "../../src/ui/RiverWorkspaceView";
import { renderWorkspaceShell } from "../../src/ui/renderers";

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
