import { describe, expect, it } from "vitest";
import { createPatternCandidatesMarkdown, extractPatternCandidatesFromThread } from "../../src/core/patterns/patternCandidates";

describe("pattern candidates", () => {
  it("extracts pattern candidates from timeline events and pattern sections", () => {
    const candidates = extractPatternCandidatesFromThread({
      path: "River/Threads/task.md",
      title: "Task",
      markdown: [
        "# Task",
        "",
        "## Timeline",
        "",
        "### 2026-06-08T10:00:00.000Z · pattern-candidate",
        "",
        "- id: pattern-candidate-1",
        "- actor: River",
        "- title: Retry flaky checkout tests with isolated cache",
        "- status: candidate",
        "",
        "> Repeated checkout failures recovered after cache isolation.",
        "",
        "## Pattern Candidates",
        "",
        "### Prefer PTY for interactive coding agents",
        "",
        "- status: candidate",
        "- source: current task thread"
      ].join("\n")
    });

    expect(candidates.map((candidate) => candidate.title)).toEqual([
      "Retry flaky checkout tests with isolated cache",
      "Prefer PTY for interactive coding agents"
    ]);
    expect(createPatternCandidatesMarkdown(candidates)).toContain("# River Pattern Candidates");
    expect(createPatternCandidatesMarkdown(candidates)).toContain("[[River/Threads/task.md|task]]");
  });
});

