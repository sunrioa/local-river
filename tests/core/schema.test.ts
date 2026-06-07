import { describe, expect, it } from "vitest";
import {
  createTaskThreadMarkdown,
  keywordSearch,
  runRiver,
  syncOpenActionsMarkdown,
  type RiverAction,
  type RiverAgentSession,
  type RiverDecision,
  type RiverMemoryDocument,
  type RiverSkill,
  type RiverTaskThread
} from "../../src/core";

describe("River Core schema boundary", () => {
  it("models a task thread with stable task-thread metadata", () => {
    const thread: RiverTaskThread = {
      river: {
        type: "task-thread",
        id: "thread-1",
        status: "active",
        title: "Refund API",
        created: "2026-06-07T00:00:00.000Z",
        updated: "2026-06-07T00:00:00.000Z",
        provider: "openai",
        model: "codex"
      },
      sections: {
        currentGoal: "Ship the refund flow",
        background: "Customer support needs faster refunds",
        constraints: ["Do not change billing schema"],
        pinnedContext: ["ADR-042"],
        investigationLog: [],
        riverTurns: [],
        decisions: [],
        actions: [],
        patternCandidates: [],
        finalSummary: ""
      }
    };

    expect(thread.river.type).toBe("task-thread");
    expect(thread.river.status).toBe("active");
    expect(thread.sections.constraints).toContain("Do not change billing schema");
  });

  it("models actions, decisions, and agent sessions for future TUI and bridge clients", () => {
    const action: RiverAction = {
      id: "act-1",
      status: "open",
      text: "Run tests",
      sourceThreadId: "thread-1",
      created: "2026-06-07T00:00:00.000Z"
    };
    const decision: RiverDecision = {
      id: "dec-1",
      status: "accepted",
      topic: "Billing schema",
      decision: "Use adapter, do not migrate schema",
      reason: "Migration risk is too high",
      sourceThreadId: "thread-1",
      created: "2026-06-07T00:00:00.000Z"
    };
    const session: RiverAgentSession = {
      id: "session-1",
      status: "running",
      user: "elaina",
      device: "workstation-1",
      repo: "payments-api",
      branch: "feature/refunds",
      worktree: "C:/repo/payments-api",
      agent: {
        type: "codex",
        label: "Codex"
      },
      startedAt: "2026-06-07T00:00:00.000Z",
      updatedAt: "2026-06-07T00:00:00.000Z",
      threadId: "thread-1"
    };

    expect(action.status).toBe("open");
    expect(decision.status).toBe("accepted");
    expect(session.agent.type).toBe("codex");
  });

  it("models lightweight memory and skill knowledge without requiring embeddings", () => {
    const memory: RiverMemoryDocument = {
      id: "memory-1",
      scope: "project",
      facts: [
        {
          id: "fact-1",
          text: "Billing schema changes require ADR approval",
          source: "ADR-042",
          updated: "2026-06-07T00:00:00.000Z"
        }
      ],
      maxCharacters: 4000
    };
    const skill: RiverSkill = {
      id: "skill-1",
      name: "Review Codex PR",
      description: "Review a Codex-generated pull request against project ADRs",
      triggers: ["codex", "pull request", "ADR"],
      body: "Check tests, changed files, and relevant ADRs."
    };

    expect(memory.scope).toBe("project");
    expect(memory.facts[0].source).toBe("ADR-042");
    expect(skill.triggers).toContain("codex");
  });

  it("re-exports reusable existing River helpers through the core boundary", () => {
    const markdown = createTaskThreadMarkdown({
      title: "Task",
      status: "active",
      providerId: "openai",
      model: "codex",
      created: "2026-06-07",
      updated: "2026-06-07"
    });
    const sources = keywordSearch(
      [{ path: "RIVER.md", title: "River", content: "Codex should follow ADR-042" }],
      "Codex ADR",
      [],
      4
    );
    const actions = syncOpenActionsMarkdown([
      {
        path: "River/Threads/2026-06-07_task.md",
        title: "Task",
        markdown: "## 行动项\n\n- [ ] Run tests\n"
      }
    ]);

    expect(markdown).toContain("## 当前目标");
    expect(sources[0].path).toBe("RIVER.md");
    expect(actions).toContain("- [ ] Run tests");
    expect(typeof runRiver).toBe("function");
  });
});
