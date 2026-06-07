import { describe, expect, it } from "vitest";
import { buildTuiContextPreview } from "../src/previewModel";
import type { RiverTuiVaultIndex } from "../src/vaultIndex";

describe("buildTuiContextPreview", () => {
  it("combines selected thread, River knowledge files, and keyword sources", () => {
    const index: RiverTuiVaultIndex = {
      vaultPath: "C:/Vault",
      riverRoot: "River",
      threads: [
        {
          path: "River/Threads/2026-06-07_provider-routing.md",
          title: "Provider routing",
          basename: "2026-06-07_provider-routing",
          content: "# Provider routing\n\n## 当前目标\n\n选择每个任务的 Provider。"
        }
      ],
      notes: [
        { path: "RIVER.md", title: "River", content: "# River\n\nUse task-visible context." },
        { path: "RIVER_MEMORY.md", title: "Memory", content: "# Memory\n\n- Provider selection is per task" },
        {
          path: "RIVER_DECISIONS.md",
          title: "Decisions",
          content: "## Provider selection\n- status: accepted\n- decision: Select provider per task thread\n- reason: Different jobs need different models"
        },
        {
          path: "RIVER_SKILLS/review.md",
          title: "Review",
          content: "---\nname: Review Agent Work\ndescription: Check tests and decisions\ntriggers: review, codex\n---\n\nReview diffs."
        },
        { path: "Docs/provider.md", title: "Provider docs", content: "# Provider docs\n\nProvider routing should cite source paths." }
      ]
    };

    const preview = buildTuiContextPreview({
      index,
      selectedThreadPath: "River/Threads/2026-06-07_provider-routing.md",
      prompt: "provider source paths",
      keywordResultLimit: 4
    });

    expect(preview.threadExcerpt).toContain("选择每个任务的 Provider");
    expect(preview.projectContextFiles.map((file) => file.path)).toContain("RIVER.md");
    expect(preview.memoryFacts.map((fact) => fact.text)).toContain("Provider selection is per task");
    expect(preview.decisions.map((decision) => decision.decision)).toContain("Select provider per task thread");
    expect(preview.skills.map((skill) => skill.name)).toContain("Review Agent Work");
    expect(preview.keywordSources.map((source) => source.path)).toContain("Docs/provider.md");
  });
});
