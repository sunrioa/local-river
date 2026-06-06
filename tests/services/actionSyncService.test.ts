import { describe, expect, it } from "vitest";
import { syncOpenActionsMarkdown } from "../../src/services/actionSyncService";

describe("syncOpenActionsMarkdown", () => {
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
});
