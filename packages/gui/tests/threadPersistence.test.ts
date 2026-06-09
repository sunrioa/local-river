import { describe, expect, it, vi } from "vitest";
import { persistGuiRiverTurn, persistGuiTaskProvider, persistGuiTimelineEvent, syncGuiOpenActionsIndex } from "../src/threadPersistence";
import type { RiverGuiVaultIndex } from "../src/guiVaultAdapter";

describe("persistGuiRiverTurn", () => {
  it("appends a River turn to the selected Markdown thread and writes it through the thread writer", async () => {
    const writeMarkdown = vi.fn().mockResolvedValue(undefined);
    const index: RiverGuiVaultIndex = {
      vaultPath: "C:/Vault",
      riverRoot: "River",
      threads: [
        {
          path: "River/Threads/task.md",
          title: "Task",
          basename: "task",
          content: "# Task\n\n## River 回合\n"
        }
      ],
      notes: [],
      threadWriters: {
        "River/Threads/task.md": { writeMarkdown }
      }
    };

    const markdown = await persistGuiRiverTurn({
      index,
      threadPath: "River/Threads/task.md",
      prompt: "下一步做什么？",
      response: "继续写回 Markdown。",
      providerId: "openai",
      model: "gpt-4.1",
      sources: [{ path: "RIVER_MEMORY.md", title: "Memory", score: 8, excerpt: "Keep turns visible." }],
      language: "zh-CN"
    });

    expect(markdown).toContain("#### 提示词");
    expect(markdown).toContain("> 下一步做什么？");
    expect(markdown).toContain("> 继续写回 Markdown。");
    expect(writeMarkdown).toHaveBeenCalledWith(markdown);
  });

  it("syncs open actions from GUI task threads into the global action index writer", async () => {
    const writeMarkdown = vi.fn().mockResolvedValue(undefined);
    const index: RiverGuiVaultIndex = {
      vaultPath: "C:/Vault",
      riverRoot: "River",
      threads: [
        {
          path: "River/Threads/task.md",
          title: "Task",
          basename: "task",
          content: "# Task\n\n## 行动项\n\n- [ ] 更新 GUI action index\n"
        }
      ],
      notes: [],
      actionIndexWriter: { writeMarkdown }
    };

    const markdown = await syncGuiOpenActionsIndex(index, "zh-CN");

    expect(markdown).toContain("# 未完成行动项");
    expect(markdown).toContain("[[River/Threads/task.md|Task]]");
    expect(markdown).toContain("- [ ] 更新 GUI action index");
    expect(writeMarkdown).toHaveBeenCalledWith(markdown);
  });

  it("persists GUI timeline action events and syncs them into the global action index", async () => {
    const threadWriteMarkdown = vi.fn().mockResolvedValue(undefined);
    const actionWriteMarkdown = vi.fn().mockResolvedValue(undefined);
    const index: RiverGuiVaultIndex = {
      vaultPath: "C:/Vault",
      riverRoot: "River",
      threads: [
        {
          path: "River/Threads/task.md",
          title: "Task",
          basename: "task",
          content: "# Task\n\n## Timeline\n\n## 行动项\n"
        }
      ],
      notes: [],
      threadWriters: {
        "River/Threads/task.md": { writeMarkdown: threadWriteMarkdown }
      },
      actionIndexWriter: { writeMarkdown: actionWriteMarkdown }
    };

    const markdown = await persistGuiTimelineEvent({
      index,
      threadPath: "River/Threads/task.md",
      event: {
        id: "action-1",
        type: "action",
        timestamp: "2026-06-08T08:00:00.000Z",
        actor: "reviewer",
        text: "Write GUI-only usage docs.",
        status: "open",
        owner: "Docs"
      }
    });

    expect(markdown).toContain("action-1");
    expect(markdown).toContain("Write GUI-only usage docs.");
    expect(threadWriteMarkdown).toHaveBeenCalledWith(markdown);

    const updatedIndex = {
      ...index,
      threads: [{ ...index.threads[0]!, content: markdown! }]
    };
    const actionIndex = await syncGuiOpenActionsIndex(updatedIndex, "en");

    expect(actionIndex).toContain("- [ ] Write GUI-only usage docs.");
    expect(actionIndex).toContain("- owner: Docs");
    expect(actionWriteMarkdown).toHaveBeenCalledWith(actionIndex);
  });

  it("persists the selected Provider and model to task thread frontmatter", async () => {
    const writeMarkdown = vi.fn().mockResolvedValue(undefined);
    const index: RiverGuiVaultIndex = {
      vaultPath: "C:/Vault",
      riverRoot: "River",
      threads: [
        {
          path: "River/Threads/task.md",
          title: "Task",
          basename: "task",
          content: [
            "---",
            "river:",
            "  type: task-thread",
            "  provider: openai",
            "  model: gpt-4.1",
            "  updated: 2026-06-06",
            "---",
            "",
            "# Task"
          ].join("\n")
        }
      ],
      notes: [],
      threadWriters: {
        "River/Threads/task.md": { writeMarkdown }
      }
    };

    const markdown = await persistGuiTaskProvider({
      index,
      threadPath: "River/Threads/task.md",
      providerId: "anthropic",
      model: "claude-sonnet-4",
      updated: "2026-06-07"
    });

    expect(markdown).toContain("provider: anthropic");
    expect(markdown).toContain("model: claude-sonnet-4");
    expect(markdown).toContain("updated: 2026-06-07");
    expect(markdown).toContain("# Task");
    expect(writeMarkdown).toHaveBeenCalledWith(markdown);
  });
});
