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
