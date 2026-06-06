import { Notice, Plugin, type TAbstractFile, type WorkspaceLeaf } from "obsidian";
import { PLUGIN_NAME, VIEW_TYPE_RIVER_WORKSPACE } from "./constants";
import type { ProviderProfile, RiverSettings } from "./types";
import { RiverSettingTab } from "./settings/RiverSettingTab";
import { mergeSettings } from "./settings/settingsStore";
import { RiverWorkspaceView } from "./ui/RiverWorkspaceView";
import { findProviderProfile } from "./providers/providerRegistry";
import { TaskThreadService } from "./services/taskThreadService";
import { ObsidianRiverVault } from "./vault/RiverVault";
import { t } from "./i18n";
import { isTaskThreadMarkdownPath, syncOpenActions } from "./services/actionSyncService";

export default class LocalRiverPlugin extends Plugin {
  declare settings: RiverSettings;
  private actionSyncQueue: Promise<void> = Promise.resolve();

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
    this.registerActionSyncEvents();
  }

  async activateView(): Promise<void> {
    const leaf = this.app.workspace?.getRightLeaf(true);
    if (!leaf) {
      new Notice(t(this.settings.language, "notice.workspaceUnavailable"));
      return;
    }

    await leaf.setViewState({ type: VIEW_TYPE_RIVER_WORKSPACE, active: true });
    this.app.workspace?.revealLeaf(leaf);
    new Notice(t(this.settings.language, "notice.workspaceOpened"));
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  async createTaskFromWorkspace(root: HTMLElement): Promise<void> {
    if (!this.app.vault) {
      new Notice(t(this.settings.language, "notice.vaultUnavailable"));
      return;
    }

    const titleInput = root.querySelector<HTMLInputElement>(".local-river-task-title");
    const title = titleInput?.value.trim();
    if (!title) {
      new Notice(t(this.settings.language, "notice.enterTaskTitle"));
      return;
    }

    try {
      const providerSelect = root.querySelector<HTMLSelectElement>(".local-river-provider-select");
      const provider = this.findWorkspaceProvider(providerSelect?.value);
      const riverVault = new ObsidianRiverVault(this.app.vault);
      const service = new TaskThreadService(riverVault, this.settings.riverRoot);
      const date = new Date().toISOString().slice(0, 10);
      const path = await service.createTask(title, provider.id, provider.defaultModel, date, this.settings.language);
      await this.syncOpenActionsSafely();
      new Notice(t(this.settings.language, "notice.taskCreated", { path }));
    } catch {
      new Notice(t(this.settings.language, "notice.taskCreateFailed"));
    }
  }

  private findWorkspaceProvider(selectedProviderId: string | undefined): ProviderProfile {
    const selectedProvider = this.settings.providers.find((provider) => provider.id === selectedProviderId);
    if (selectedProvider) {
      return selectedProvider;
    }

    return findProviderProfile(this.settings.providers, this.settings.defaultProviderId);
  }

  private registerActionSyncEvents(): void {
    const vault = this.app.vault;
    this.registerEvent(
      vault.on("create", (file: TAbstractFile) => {
        this.syncActionsIfTaskThreadChanged(file);
      })
    );
    this.registerEvent(
      vault.on("modify", (file: TAbstractFile) => {
        this.syncActionsIfTaskThreadChanged(file);
      })
    );
    this.registerEvent(
      vault.on("delete", (file: TAbstractFile) => {
        this.syncActionsIfTaskThreadChanged(file);
      })
    );
  }

  private syncActionsIfTaskThreadChanged(file: TAbstractFile): void {
    if (!isTaskThreadMarkdownPath(file.path, this.settings.riverRoot)) {
      return;
    }

    void this.syncOpenActionsSafely();
  }

  private async syncOpenActionsSafely(): Promise<void> {
    this.actionSyncQueue = this.actionSyncQueue.then(
      () => this.runOpenActionsSync(),
      () => this.runOpenActionsSync()
    );
    return this.actionSyncQueue;
  }

  private async runOpenActionsSync(): Promise<void> {
    try {
      await syncOpenActions(new ObsidianRiverVault(this.app.vault), this.settings.riverRoot, this.settings.language);
    } catch {
      new Notice(t(this.settings.language, "notice.actionSyncFailed"));
    }
  }
}
