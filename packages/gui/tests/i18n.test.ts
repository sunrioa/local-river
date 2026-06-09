import { describe, expect, it } from "vitest";
import { getGuiCopy } from "../src/i18n";

describe("getGuiCopy", () => {
  it("returns English and Chinese labels for the River GUI", () => {
    expect(getGuiCopy("en").tasks).toBe("Tasks");
    expect(getGuiCopy("en").loadVault).toBe("Load vault");
    expect(getGuiCopy("en").bridgeUrl).toBe("Bridge URL");
    expect(getGuiCopy("en").vaultPathSetting).toBe("Vault path");
    expect(getGuiCopy("en").createTask).toBe("Create task");
    expect(getGuiCopy("en").contextPreviewUpdated(2)).toContain("2 keyword sources");
    expect(getGuiCopy("en").taskProviderUpdated("openai", "gpt-4.1")).toContain("openai / gpt-4.1");
    expect(getGuiCopy("en").agentCorrection).toBe("Send correction");
    expect(getGuiCopy("zh-CN").tasks).toBe("任务");
    expect(getGuiCopy("zh-CN").loadVault).toBe("加载 Vault");
    expect(getGuiCopy("zh-CN").bridgeUrl).toBe("Bridge 地址");
    expect(getGuiCopy("zh-CN").vaultPathSetting).toBe("Vault 路径");
    expect(getGuiCopy("zh-CN").createTask).toBe("创建任务");
    expect(getGuiCopy("zh-CN").contextPreviewUpdated(2)).toContain("2 个");
    expect(getGuiCopy("zh-CN").taskProviderUpdated("openai", "gpt-4.1")).toContain("openai / gpt-4.1");
    expect(getGuiCopy("zh-CN").agentCorrection).toBe("发送纠偏");
  });
});
