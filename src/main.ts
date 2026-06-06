import { Notice, Plugin, type WorkspaceLeaf } from "obsidian";
import { PLUGIN_NAME, VIEW_TYPE_RIVER_WORKSPACE } from "./constants";
import type { ProviderProfile, RiverSettings } from "./types";
import { RiverSettingTab } from "./settings/RiverSettingTab";
import { mergeSettings } from "./settings/settingsStore";
import { RiverWorkspaceView } from "./ui/RiverWorkspaceView";
import { findProviderProfile } from "./providers/providerRegistry";
import { TaskThreadService } from "./services/taskThreadService";
import { ObsidianRiverVault } from "./vault/RiverVault";

export default class LocalRiverPlugin extends Plugin {
  declare settings: RiverSettings;

  async onload(): Promise<void> {
    this.settings = mergeSettings((await this.loadData()) as Partial<RiverSettings> | undefined);
    this.addSettingTab(new RiverSettingTab(this));
    this.registerView(VIEW_TYPE_RIVER_WORKSPACE, (leaf: WorkspaceLeaf) => new RiverWorkspaceView(leaf, this));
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
    const leaf = this.app.workspace?.getRightLeaf(true);
    if (!leaf) {
      new Notice("Local River workspace is unavailable");
      return;
    }

    await leaf.setViewState({ type: VIEW_TYPE_RIVER_WORKSPACE, active: true });
    this.app.workspace?.revealLeaf(leaf);
    new Notice("Local River workspace opened");
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  async createTaskFromWorkspace(root: HTMLElement): Promise<void> {
    if (!this.app.vault) {
      new Notice("Local River vault is unavailable");
      return;
    }

    const titleInput = root.querySelector<HTMLInputElement>(".local-river-task-title");
    const title = titleInput?.value.trim();
    if (!title) {
      new Notice("Enter a task title first");
      return;
    }

    try {
      const providerSelect = root.querySelector<HTMLSelectElement>(".local-river-provider-select");
      const provider = this.findWorkspaceProvider(providerSelect?.value);
      const service = new TaskThreadService(new ObsidianRiverVault(this.app.vault), this.settings.riverRoot);
      const date = new Date().toISOString().slice(0, 10);
      const path = await service.createTask(title, provider.id, provider.defaultModel, date, this.settings.language);
      new Notice(`Created River task: ${path}`);
    } catch {
      new Notice("Could not create River task. Check your River settings and vault permissions.");
    }
  }

  private findWorkspaceProvider(selectedProviderId: string | undefined): ProviderProfile {
    const selectedProvider = this.settings.providers.find((provider) => provider.id === selectedProviderId);
    if (selectedProvider) {
      return selectedProvider;
    }

    return findProviderProfile(this.settings.providers, this.settings.defaultProviderId);
  }
}
