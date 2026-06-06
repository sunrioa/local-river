import { describe, expect, it } from "vitest";
import { syncOpenActionsMarkdown } from "../../src/services/actionSyncService";

describe("syncOpenActionsMarkdown", () => {
  it("renders a stable empty aggregate for an empty source list", () => {
    expect(syncOpenActionsMarkdown([])).toBe("# Open Actions\n\nNo open actions.\n");
  });

  it("creates an open action aggregation with source links", () => {
    const result = syncOpenActionsMarkdown([
      {
        path: "River/Threads/2026-06-06_task.md",
        title: "Task",
        markdown: "## Actions\n\n- [ ] Research API\n- [x] Done item\n"
      }
    ]);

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
    expect(result).toContain("- [ ] 跟进 API Key 配置\n  - source: [[River/Threads/2026-06-06_中文任务.md|中文任务]]");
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

    expect(result).toBe("# Open Actions\n\nNo open actions.\n");
  });

  it("aggregates only open Actions-section items from sources that have them", () => {
    const result = syncOpenActionsMarkdown([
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
    ]);

    expect(result).toContain("## [[River/Threads/2026-06-06_first.md|First]]");
    expect(result).toContain("- [ ] Follow up");
    expect(result).toContain("## [[River/Threads/2026-06-06_second.md|Second]]");
    expect(result).toContain("- [ ] Draft note");
    expect(result).not.toContain("Empty");
    expect(result).not.toContain("Ignore summary item");
    expect(result).not.toContain("Already handled");
  });

  it("sanitizes wikilink-breaking source titles and paths without changing action Markdown", () => {
    const result = syncOpenActionsMarkdown([
      {
        path: "River/Threads/2026-06-06_bad|path]]name.md",
        title: "Task | bad ]]\nlabel",
        markdown: "## Actions\n\n- [ ] Review **bold** [doc](https://example.com?a=1|b=2)\n"
      }
    ]);

    expect(result).toContain("## [[River/Threads/2026-06-06_bad-path--name.md|Task - bad -- label]]");
    expect(result).toContain(
      "- [ ] Review **bold** [doc](https://example.com?a=1|b=2)\n" +
        "  - source: [[River/Threads/2026-06-06_bad-path--name.md|Task - bad -- label]]"
    );
  });
});
