import { Notice, Plugin, type WorkspaceLeaf } from "obsidian";
import { PLUGIN_NAME, VIEW_TYPE_RIVER_WORKSPACE } from "./constants";
import type { RiverSettings } from "./types";
import { RiverSettingTab } from "./settings/RiverSettingTab";
import { mergeSettings } from "./settings/settingsStore";
import { RiverWorkspaceView } from "./ui/RiverWorkspaceView";

export default class LocalRiverPlugin extends Plugin {
  declare settings: RiverSettings;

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
    const leaf = this.app.workspace?.getRightLeaf(false);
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
}
