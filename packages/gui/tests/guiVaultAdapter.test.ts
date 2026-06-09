import { describe, expect, it } from "vitest";
import { buildGuiStateFromVaultIndex } from "../src/guiVaultAdapter";

describe("buildGuiStateFromVaultIndex", () => {
  it("builds GUI state from real Markdown notes, task threads, actions, and context", () => {
    const state = buildGuiStateFromVaultIndex({
      index: {
        vaultPath: "C:/Vault",
        riverRoot: "River",
        threads: [
          {
            path: "River/Threads/2026-06-07_provider-routing.md",
            title: "Provider routing",
            basename: "2026-06-07_provider-routing",
            content: [
              "---",
              "river:",
              "  channel: infra-debug",
              "  provider: anthropic",
              "  model: claude-sonnet-4",
              "  updated: 2026-06-07",
              "---",
              "",
              "# Provider routing",
              "",
              "## 当前目标",
              "",
              "Choose Provider per task.",
              "",
              "## Timeline",
              "",
              "### 2026-06-08T08:00:00.000Z · decision",
              "",
              "- id: decision-1",
              "- actor: lead",
              "- topic: Provider selection",
              "- status: accepted",
              "",
              "> Select provider per task thread.",
              "",
              "## 行动项",
              "",
              "- [ ] Persist provider in frontmatter",
              "- [x] Draft GUI shell"
            ].join("\n")
          }
        ],
        notes: [
          {
            path: "River/Channels/infra-debug.md",
            title: "Infra Debug",
            content: [
              "---",
              "type: river-channel",
              "id: infra-debug",
              "name: Infra Debug",
              "visibility: restricted",
              "allowAgentLaunch: true",
              "allowPatternMining: true",
              "sensitive: false",
              "---",
              "",
              "# Infra Debug"
            ].join("\n")
          },
          { path: "RIVER.md", title: "River", content: "# River\n\nUse visible task threads." },
          { path: "RIVER_MEMORY.md", title: "Memory", content: "# Memory\n\n- Provider selection is per task" },
          {
            path: "RIVER_DECISIONS.md",
            title: "Decisions",
            content: "## Provider selection\n- status: accepted\n- decision: Select provider per task thread\n- reason: Different jobs need different models"
          },
          { path: "Docs/provider-routing.md", title: "Provider routing docs", content: "Provider routing should cite source paths." },
          {
            path: "River/AgentSessions/session-codex.md",
            title: "Codex session",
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
              "startedAt: 2026-06-08T08:00:00.000Z",
              "updatedAt: 2026-06-08T08:30:00.000Z",
              "threadId: River/Threads/2026-06-07_provider-routing.md",
              "changedFiles: src/App.tsx, README.md",
              "testResult: passed",
              "---"
            ].join("\n")
          }
        ]
      },
      selectedTaskId: "river-threads-2026-06-07-provider-routing",
      prompt: "provider source paths",
      language: "zh-CN"
    });

    expect(state.selectedTask.title).toBe("Provider routing");
    expect(state.selectedTask.path).toBe("River/Threads/2026-06-07_provider-routing.md");
    expect(state.selectedTask.provider).toBe("Anthropic");
    expect(state.selectedTask.project).toBe("infra-debug");
    expect(state.channels).toEqual([
      expect.objectContaining({ id: "infra-debug", name: "Infra Debug", visibility: "restricted", threadCount: 1 })
    ]);
    expect(state.selectedTask.model).toBe("claude-sonnet-4");
    expect(state.selectedTask.summary).toBe("Choose Provider per task.");
    expect(state.context.keywordSources.map((source) => source.path)).toContain("Docs/provider-routing.md");
    expect(state.context.memoryFacts).toContain("Provider selection is per task");
    expect(state.context.decisions.map((decision) => decision.decision)).toContain("Select provider per task thread");
    expect(state.openActions.map((action) => action.text)).toEqual(["Persist provider in frontmatter"]);
    expect(state.agentSessions[0]).toMatchObject({
      id: "session-codex",
      agent: "Codex",
      status: "waiting",
      repo: "obsidian-local-river",
      changedFiles: 2,
      tests: "passed"
    });
    expect(state.threadTurns[0]).toMatchObject({
      badge: "决策",
      content: "Provider selection: Select provider per task thread."
    });
  });
});
