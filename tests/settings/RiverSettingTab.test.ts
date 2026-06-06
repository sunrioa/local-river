import { describe, expect, it, vi } from "vitest";
import { RiverSettingTab } from "../../src/settings/RiverSettingTab";
import { DEFAULT_SETTINGS } from "../../src/settings/defaults";
import type { RiverSettings } from "../../src/types";

function createPlugin(settings: RiverSettings = structuredClone(DEFAULT_SETTINGS)) {
  return {
    app: {},
    settings,
    saveSettings: vi.fn(async () => undefined)
  };
}

function renderTab(plugin = createPlugin()) {
  const tab = new RiverSettingTab(plugin as never);
  document.body.appendChild(tab.containerEl);
  tab.display();
  return { plugin, tab };
}

function labels(root: HTMLElement): string[] {
  return Array.from(root.querySelectorAll(".setting-item-name")).map((element) => element.textContent ?? "");
}

async function change(element: HTMLInputElement | HTMLSelectElement, value: string): Promise<void> {
  element.value = value;
  element.dispatchEvent(new Event("change", { bubbles: true }));
  await Promise.resolve();
}

describe("RiverSettingTab", () => {
  it("renders language selector using current language copy", () => {
    const { tab } = renderTab();

    expect(labels(tab.containerEl)).toContain("界面语言");
    expect(tab.containerEl.textContent).toContain("River 文件夹");

    const languageSelect = tab.containerEl.querySelector<HTMLSelectElement>("select");
    expect(languageSelect?.value).toBe("zh-CN");
    expect(Array.from(languageSelect?.options ?? []).map((option) => option.textContent)).toEqual(["中文", "English"]);
  });

  it("saves language changes and re-renders settings copy", async () => {
    const { plugin, tab } = renderTab();
    const languageSelect = tab.containerEl.querySelector<HTMLSelectElement>("select");

    await change(languageSelect!, "en");

    expect(plugin.settings.language).toBe("en");
    expect(plugin.saveSettings).toHaveBeenCalledTimes(1);
    expect(labels(tab.containerEl)).toContain("Language");
    expect(tab.containerEl.textContent).toContain("River folder");
    expect(tab.containerEl.textContent).toContain("Provider settings");
  });

  it("keeps existing River folder and default provider settings", async () => {
    const { plugin, tab } = renderTab();
    const riverFolderInput = Array.from(tab.containerEl.querySelectorAll<HTMLInputElement>("input")).find((input) => input.value === "River");
    const defaultProviderSelect = Array.from(tab.containerEl.querySelectorAll<HTMLSelectElement>("select")).find((select) => select.value === "openai");

    await change(riverFolderInput!, "Projects/River");
    await change(defaultProviderSelect!, "anthropic");

    expect(plugin.settings.riverRoot).toBe("Projects/River");
    expect(plugin.settings.defaultProviderId).toBe("anthropic");
    expect(plugin.saveSettings).toHaveBeenCalledTimes(2);
  });

  it("renders provider settings section and built-in provider profiles", () => {
    const { tab } = renderTab();

    expect(tab.containerEl.textContent).toContain("Provider 配置");
    expect(tab.containerEl.textContent).toContain("OpenAI (openai-compatible)");
    expect(tab.containerEl.textContent).toContain("Anthropic (anthropic)");
    expect(tab.containerEl.textContent).toContain("Gemini (gemini)");
  });

  it("allows editing OpenAI-compatible provider name, base URL, API key, and default model", async () => {
    const { plugin, tab } = renderTab();
    const openai = plugin.settings.providers[0];
    const inputs = Array.from(tab.containerEl.querySelectorAll<HTMLInputElement>("input"));
    const nameInput = inputs.find((input) => input.value === "OpenAI");
    const baseUrlInput = inputs.find((input) => input.value === "https://api.openai.com/v1");
    const apiKeyInputs = inputs.filter((input) => input.type === "password");
    const modelInput = inputs.find((input) => input.value === "gpt-4.1");

    await change(nameInput!, "OpenAI Local");
    await change(baseUrlInput!, "https://gateway.example/v1");
    await change(apiKeyInputs[0], "sk-openai");
    await change(modelInput!, "gpt-4.1-mini");

    expect(openai.name).toBe("OpenAI Local");
    expect(openai.baseUrl).toBe("https://gateway.example/v1");
    expect(openai.apiKey).toBe("sk-openai");
    expect(openai.defaultModel).toBe("gpt-4.1-mini");
    expect(plugin.saveSettings).toHaveBeenCalledTimes(4);
  });

  it("allows editing Anthropic and Gemini provider fields without rendering base URL fields", async () => {
    const { plugin, tab } = renderTab();
    const inputs = Array.from(tab.containerEl.querySelectorAll<HTMLInputElement>("input"));

    expect(inputs.filter((input) => input.value.includes("/v1"))).toHaveLength(1);
    expect(inputs.filter((input) => input.type === "password")).toHaveLength(3);

    await change(inputs.find((input) => input.value === "Anthropic")!, "Anthropic Work");
    await change(inputs.find((input) => input.value === "claude-3-7-sonnet-latest")!, "claude-sonnet");
    await change(inputs.find((input) => input.value === "Gemini")!, "Gemini Work");
    await change(inputs.find((input) => input.value === "gemini-2.0-flash")!, "gemini-flash");

    expect(plugin.settings.providers[1]).toMatchObject({
      name: "Anthropic Work",
      defaultModel: "claude-sonnet"
    });
    expect(plugin.settings.providers[1]).not.toHaveProperty("baseUrl");
    expect(plugin.settings.providers[2]).toMatchObject({
      name: "Gemini Work",
      defaultModel: "gemini-flash"
    });
    expect(plugin.settings.providers[2]).not.toHaveProperty("baseUrl");
    expect(plugin.saveSettings).toHaveBeenCalledTimes(4);
  });
});
