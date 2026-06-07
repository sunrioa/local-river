import { describe, expect, it } from "vitest";
import { getTaskThreadSections, t } from "../src/i18n";

describe("i18n", () => {
  it("returns Chinese copy by default language key", () => {
    expect(t("zh-CN", "workspace.tasks")).toBe("任务");
    expect(t("zh-CN", "workspace.newTask")).toBe("新建任务");
    expect(t("zh-CN", "workspace.previewContext")).toBe("预览上下文");
  });

  it("returns English copy when English is selected", () => {
    expect(t("en", "workspace.tasks")).toBe("Tasks");
    expect(t("en", "workspace.newTask")).toBe("New task");
    expect(t("en", "workspace.previewContext")).toBe("Preview context");
  });

  it("falls back to English when a key is missing", () => {
    expect(t("zh-CN", "missing.key")).toBe("missing.key");
  });

  it("exposes task thread sections for both languages", () => {
    expect(getTaskThreadSections("zh-CN")).toContain("行动项");
    expect(getTaskThreadSections("en")).toContain("Actions");
  });
});
