import type { TFile } from "obsidian";
import { describe, expect, it } from "vitest";
import { isTaskThreadMarkdownPath, syncOpenActions, syncOpenActionsMarkdown } from "../../src/services/actionSyncService";
import type { RiverVault } from "../../src/vault/RiverVault";

class MemoryVault implements RiverVault {
  files = new Map<string, string>();
  folders: string[] = [];

  async ensureFolder(path: string): Promise<void> {
    this.folders.push(path);
  }

  async read(path: string): Promise<string> {
    return this.files.get(path) ?? "";
  }

  async write(path: string, content: string): Promise<void> {
    this.files.set(path, content);
  }

  async create(path: string, content: string): Promise<void> {
    this.files.set(path, content);
  }

  async process(path: string, update: (content: string) => string): Promise<void> {
    this.files.set(path, update(this.files.get(path) ?? ""));
  }

  exists(path: string): boolean {
    return this.files.has(path);
  }

  listMarkdownFiles(): TFile[] {
    return Array.from(this.files.keys()).map((path) => ({
      path,
      name: path.split("/").pop() ?? path,
      basename: (path.split("/").pop() ?? path).replace(/\.md$/, ""),
      extension: "md"
    })) as TFile[];
  }
}

describe("syncOpenActionsMarkdown", () => {
  it("renders a stable empty aggregate for an empty source list", () => {
    expect(syncOpenActionsMarkdown([])).toBe("# 未完成行动项\n\n没有未完成行动项。\n");
    expect(syncOpenActionsMarkdown([], "en")).toBe("# Open Actions\n\nNo open actions.\n");
  });

  it("creates an open action aggregation with source links", () => {
    const result = syncOpenActionsMarkdown(
      [
        {
          path: "River/Threads/2026-06-06_task.md",
          title: "Task",
          markdown: "## Actions\n\n- [ ] Research API\n- [x] Done item\n"
        }
      ],
      "en"
    );

    expect(result).toContain("# Open Actions");
    expect(result).toContain("## [[River/Threads/2026-06-06_task.md|Task]]");
    expect(result).toContain("- [ ] Research API\n  - source: [[River/Threads/2026-06-06_task.md|Task]]");
    expect(result).not.toContain("Done item");
  });

  it("creates an open action aggregation from Chinese action sections", () => {
    const result = syncOpenActionsMarkdown([
      {
        path: "River/Threads/2026-06-06_中文任务.md",
        title: "中文任务",
        markdown: "## 行动项\n\n- [ ] 跟进 API Key 配置\n- [x] 已完成\n"
      }
    ]);

    expect(result).toContain("## [[River/Threads/2026-06-06_中文任务.md|中文任务]]");
    expect(result).toContain("- [ ] 跟进 API Key 配置\n  - 来源: [[River/Threads/2026-06-06_中文任务.md|中文任务]]");
    expect(result).not.toContain("已完成");
  });

  it("renders a stable empty aggregate when all sources are completed", () => {
    const result = syncOpenActionsMarkdown([
      {
        path: "River/Threads/2026-06-06_done.md",
        title: "Done",
        markdown: "## Actions\n\n- [x] Done item\n"
      }
    ]);

    expect(result).toBe("# 未完成行动项\n\n没有未完成行动项。\n");
  });

  it("aggregates only open Actions-section items from sources that have them", () => {
    const result = syncOpenActionsMarkdown(
      [
        {
          path: "River/Threads/2026-06-06_first.md",
          title: "First",
          markdown: "## Actions\n\n- [ ] Follow up\n\n## Final Summary\n\n- [ ] Ignore summary item\n"
        },
        {
          path: "River/Threads/2026-06-06_empty.md",
          title: "Empty",
          markdown: "## Actions\n\n- [x] Already handled\n"
        },
        {
          path: "River/Threads/2026-06-06_second.md",
          title: "Second",
          markdown: "## Actions\n\n- [ ] Draft note\n"
        }
      ],
      "en"
    );

    expect(result).toContain("## [[River/Threads/2026-06-06_first.md|First]]");
    expect(result).toContain("- [ ] Follow up");
    expect(result).toContain("## [[River/Threads/2026-06-06_second.md|Second]]");
    expect(result).toContain("- [ ] Draft note");
    expect(result).not.toContain("Empty");
    expect(result).not.toContain("Ignore summary item");
    expect(result).not.toContain("Already handled");
  });

  it("sanitizes wikilink-breaking source titles and paths without changing action Markdown", () => {
    const result = syncOpenActionsMarkdown(
      [
        {
          path: "River/Threads/2026-06-06_bad|path]]name.md",
          title: "Task | bad ]]\nlabel",
          markdown: "## Actions\n\n- [ ] Review **bold** [doc](https://example.com?a=1|b=2)\n"
        }
      ],
      "en"
    );

    expect(result).toContain("## [[River/Threads/2026-06-06_bad-path--name.md|Task - bad -- label]]");
    expect(result).toContain(
      "- [ ] Review **bold** [doc](https://example.com?a=1|b=2)\n" +
        "  - source: [[River/Threads/2026-06-06_bad-path--name.md|Task - bad -- label]]"
    );
  });
});

describe("syncOpenActions", () => {
  it("detects task thread Markdown paths with normalized slashes", () => {
    expect(isTaskThreadMarkdownPath("River\\Threads\\task.md", "River")).toBe(true);
    expect(isTaskThreadMarkdownPath("River/Notes/task.md", "River")).toBe(false);
    expect(isTaskThreadMarkdownPath("Other/Threads/task.md", "River")).toBe(false);
  });

  it("writes the global open action index from task thread files", async () => {
    const vault = new MemoryVault();
    vault.files.set("River/Threads/2026-06-06_task.md", "# 任务 A\n\n## 行动项\n\n- [ ] 跟进 API Key\n- [x] 已完成\n");
    vault.files.set("River/Notes/outside.md", "# Outside\n\n## 行动项\n\n- [ ] Ignore outside thread\n");

    const path = await syncOpenActions(vault, "River", "zh-CN");

    expect(path).toBe("River/Actions/open.md");
    expect(vault.folders).toEqual(["River", "River/Actions"]);
    expect(vault.files.get("River/Actions/open.md")).toContain("# 未完成行动项");
    expect(vault.files.get("River/Actions/open.md")).toContain("## [[River/Threads/2026-06-06_task.md|任务 A]]");
    expect(vault.files.get("River/Actions/open.md")).toContain("- [ ] 跟进 API Key\n  - 来源: [[River/Threads/2026-06-06_task.md|任务 A]]");
    expect(vault.files.get("River/Actions/open.md")).not.toContain("Ignore outside thread");
    expect(vault.files.get("River/Actions/open.md")).not.toContain("已完成");
  });
});
