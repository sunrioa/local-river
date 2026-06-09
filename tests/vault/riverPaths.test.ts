import { describe, expect, it } from "vitest";
import { buildRiverPaths, slugifyTitle } from "../../src/vault/riverPaths";

describe("river paths", () => {
  it("normalizes default River paths", () => {
    expect(buildRiverPaths("River")).toEqual({
      root: "River",
      channels: "River/Channels",
      defaultChannel: "River/Channels/default.md",
      threads: "River/Threads",
      decisions: "River/Decisions",
      actions: "River/Actions",
      openActions: "River/Actions/open.md",
      doneActions: "River/Actions/done.md",
      patterns: "River/Patterns",
      patternCandidates: "River/Patterns/candidates",
      approvedPatterns: "River/Patterns/approved",
      settings: "River/Settings"
    });
  });

  it("creates stable title slugs", () => {
    expect(slugifyTitle("本地 Obsidian River MVP")).toBe("本地-obsidian-river-mvp");
  });
});
