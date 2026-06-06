import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../../src/settings/defaults";
import { mergeSettings } from "../../src/settings/settingsStore";

describe("mergeSettings", () => {
  it("uses default providers when saved data is empty", () => {
    const result = mergeSettings(undefined);
    expect(result.defaultProviderId).toBe("openai");
    expect(result.providers.map((provider) => provider.id)).toEqual(["openai", "anthropic", "gemini"]);
  });

  it("preserves user provider order and fills missing folders", () => {
    const result = mergeSettings({
      providers: [
        {
          id: "deepseek",
          type: "openai-compatible",
          name: "DeepSeek",
          baseUrl: "https://api.deepseek.com",
          apiKey: "",
          defaultModel: "deepseek-chat"
        }
      ],
      defaultProviderId: "deepseek"
    });
    expect(result.providers[0].id).toBe("deepseek");
    expect(result.riverRoot).toBe(DEFAULT_SETTINGS.riverRoot);
  });

  it("defaults to Chinese language for this Vault workflow", () => {
    const result = mergeSettings(undefined);
    expect(result.language).toBe("zh-CN");
  });
});
