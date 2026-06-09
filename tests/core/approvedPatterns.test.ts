import { describe, expect, it } from "vitest";
import {
  createApprovedPattern,
  createApprovedPatternMarkdown,
  parseApprovedPatternMarkdownNotes
} from "../../src/core/patterns/approvedPatterns";

describe("approved patterns", () => {
  it("roundtrips approved pattern Markdown and ignores non-approved paths", () => {
    const pattern = createApprovedPattern({
      title: "Prefer PTY for interactive agents",
      sourceThread: "River/Threads/task.md",
      evidence: "Codex and Claude Code require a terminal for interactive input.",
      approvedBy: "lead",
      approvedAt: "2026-06-08T08:00:00.000Z"
    });
    const markdown = createApprovedPatternMarkdown(pattern);

    const parsed = parseApprovedPatternMarkdownNotes([
      { path: "River/Patterns/approved/prefer-pty.md", content: markdown },
      { path: "River/Patterns/candidates/open.md", content: markdown }
    ]);

    expect(parsed).toEqual([
      expect.objectContaining({
        id: "prefer-pty-for-interactive-agents",
        title: "Prefer PTY for interactive agents",
        sourceThread: "River/Threads/task.md",
        evidence: "Codex and Claude Code require a terminal for interactive input.",
        approvedBy: "lead"
      })
    ]);
  });
});
