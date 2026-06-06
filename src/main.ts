import { Notice, Plugin } from "obsidian";
import { PLUGIN_NAME } from "./constants";
import type { RiverSettings } from "./types";
import { RiverSettingTab } from "./settings/RiverSettingTab";
import { mergeSettings } from "./settings/settingsStore";

export default class LocalRiverPlugin extends Plugin {
  declare settings: RiverSettings;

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
