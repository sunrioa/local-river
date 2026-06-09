import { describe, expect, it } from "vitest";
import {
  createAgentCorrection,
  createAgentSessionMarkdown,
  isAgentSessionMarkdownPath,
  parseAgentSessionMarkdown,
  parseAgentSessionMarkdownNotes,
  type RiverAgentSession
} from "../../src/core";

describe("River agent session Markdown helpers", () => {
  it("detects and parses River agent session Markdown notes", () => {
    const session = parseAgentSessionMarkdown({
      path: "River/AgentSessions/session-codex.md",
      content: [
        "---",
        "id: session-codex",
        "status: waiting-review",
        "user: elaina",
        "device: laptop-01",
        "repo: obsidian-local-river",
        "branch: codex/obsidian-local-river",
        "worktree: C:/repo",
        "agentType: codex",
        "agentLabel: Codex",
        "pid: 1234",
        "transport: pty",
        "injectionSupported: true",
        "startedAt: 2026-06-08T08:00:00.000Z",
        "updatedAt: 2026-06-08T08:30:00.000Z",
        "threadId: River/Threads/task.md",
        "changedFiles: src/App.tsx, README.md",
        "testResult: passed",
        "---"
      ].join("\n")
    });

    expect(isAgentSessionMarkdownPath("River/AgentSessions/session-codex.md")).toBe(true);
    expect(session?.agent.type).toBe("codex");
    expect(session?.status).toBe("waiting-review");
    expect(session?.pid).toBe(1234);
    expect(session?.transport).toBe("pty");
    expect(session?.injectionSupported).toBe(true);
    expect(session?.changedFiles).toEqual(["src/App.tsx", "README.md"]);
    expect(session?.testResult).toBe("passed");
  });

  it("serializes sessions and corrections back to Markdown", () => {
    const session = testSession();
    const correction = createAgentCorrection({
      sessionId: session.id,
      message: "Pause before editing provider settings.",
      reviewer: "lead",
      mode: "pause-for-review",
      now: new Date("2026-06-08T08:45:00.000Z")
    });

    const markdown = createAgentSessionMarkdown({ session, corrections: [correction] });

    expect(markdown).toContain("id: session-codex");
    expect(markdown).toContain("agentType: codex");
    expect(markdown).toContain("transport: pty");
    expect(markdown).toContain("injectionSupported: true");
    expect(markdown).toContain("## Corrections");
    expect(markdown).toContain("- mode: pause-for-review");
    expect(markdown).toContain("- message: Pause before editing provider settings.");
  });

  it("sorts parsed session notes by updated time descending", () => {
    const sessions = parseAgentSessionMarkdownNotes([
      { path: "River/AgentSessions/old.md", content: createAgentSessionMarkdown({ session: { ...testSession(), id: "old", updatedAt: "2026-06-08T08:00:00.000Z" } }) },
      { path: "River/AgentSessions/new.md", content: createAgentSessionMarkdown({ session: { ...testSession(), id: "new", updatedAt: "2026-06-08T09:00:00.000Z" } }) },
      { path: "Notes/ignored.md", content: createAgentSessionMarkdown({ session: { ...testSession(), id: "ignored" } }) }
    ]);

    expect(sessions.map((session) => session.id)).toEqual(["new", "old"]);
  });
});

function testSession(): RiverAgentSession {
  return {
    id: "session-codex",
    status: "running",
    user: "elaina",
    device: "laptop-01",
    repo: "obsidian-local-river",
    branch: "codex/obsidian-local-river",
    worktree: "C:/repo",
    agent: { type: "codex", label: "Codex" },
    pid: 1234,
    transport: "pty",
    injectionSupported: true,
    startedAt: "2026-06-08T08:00:00.000Z",
    updatedAt: "2026-06-08T08:30:00.000Z",
    threadId: "River/Threads/task.md",
    changedFiles: ["src/App.tsx"],
    testResult: "passed"
  };
}
