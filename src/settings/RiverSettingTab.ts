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
    containerEl.empty();
    const language = this.plugin.settings.language;

    new Setting(containerEl)
      .setName(t(language, "settings.language.name"))
      .setDesc(t(language, "settings.language.desc"))
      .addDropdown((dropdown) => {
        dropdown.addOption("zh-CN", t(language, "settings.language.zh"));
        dropdown.addOption("en", t(language, "settings.language.en"));
        dropdown.setValue(language);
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
