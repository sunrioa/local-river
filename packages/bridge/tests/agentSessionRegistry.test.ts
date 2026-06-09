import { describe, expect, it } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { InMemoryBridgeAgentSessionRegistry, MarkdownBridgeAgentSessionRegistry } from "../src/agentSessionRegistry";

describe("InMemoryBridgeAgentSessionRegistry", () => {
  it("registers sessions and queues reviewer corrections", async () => {
    const registry = new InMemoryBridgeAgentSessionRegistry();

    const session = await registry.register({
      id: "session-codex",
      repo: "obsidian-local-river",
      branch: "codex/obsidian-local-river",
      threadId: "River/Threads/task.md",
      agentType: "codex",
      agentLabel: "Codex",
      updatedAt: "2026-06-08T08:00:00.000Z"
    });
    const correction = await registry.submitCorrection({
      sessionId: session.id,
      message: "Pause before changing provider config.",
      reviewer: "lead",
      mode: "pause-for-review"
    });

    expect(registry.list().map((item) => item.id)).toEqual(["session-codex"]);
    expect(correction.status).toBe("queued");
    expect(registry.get("session-codex")?.corrections).toHaveLength(1);
    expect(registry.get("session-codex")?.session.status).toBe("paused");
  });
});

describe("MarkdownBridgeAgentSessionRegistry", () => {
  it("persists sessions and queued corrections to River AgentSessions Markdown", async () => {
    const vaultPath = await mkdtemp(join(tmpdir(), "river-agent-sessions-"));
    const registry = new MarkdownBridgeAgentSessionRegistry({ vaultPath });

    try {
      await registry.register({
        id: "session-codex",
        repo: "obsidian-local-river",
        branch: "codex/obsidian-local-river",
        threadId: "River/Threads/task.md",
        agentType: "codex",
        agentLabel: "Codex",
        updatedAt: "2026-06-08T08:00:00.000Z"
      });
      await registry.submitCorrection({
        sessionId: "session-codex",
        message: "Pause before changing provider config.",
        reviewer: "lead",
        mode: "pause-for-review"
      });

      const markdown = await readFile(join(vaultPath, "River", "AgentSessions", "session-codex.md"), "utf8");
      const hydrated = new MarkdownBridgeAgentSessionRegistry({ vaultPath });
      await hydrated.hydrate();

      expect(markdown).toContain("## Corrections");
      expect(markdown).toContain("- reviewer: lead");
      expect(hydrated.list()[0]).toMatchObject({
        id: "session-codex",
        repo: "obsidian-local-river",
        agent: { type: "codex", label: "Codex" }
      });
    } finally {
      await rm(vaultPath, { recursive: true, force: true });
    }
  });
});
