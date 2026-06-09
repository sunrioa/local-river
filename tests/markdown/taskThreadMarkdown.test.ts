import { describe, expect, it } from "vitest";
import {
  appendTimelineEvent,
  appendFinalSummary,
  appendRiverTurn,
  createTaskThreadMarkdown,
  extractOpenActions,
  updateTaskThreadProvider
} from "../../src/markdown/taskThreadMarkdown";

describe("task thread Markdown", () => {
  it("creates a Chinese task thread by default with frontmatter and required sections", () => {
    const markdown = createTaskThreadMarkdown({
      title: "Investigate API latency",
      status: "active",
      providerId: "openai",
      model: "gpt-4.1",
      created: "2026-06-06",
      updated: "2026-06-06"
    });
    expect(markdown).toContain("type: task-thread");
    expect(markdown).toContain("channel: default");
    expect(markdown).toContain("# Investigate API latency");
    expect(markdown).toContain("## 当前目标");
    expect(markdown).toContain("## 时间线");
    expect(markdown).toContain("## 行动项");
  });

  it("writes a custom channel id to task thread frontmatter", () => {
    const markdown = createTaskThreadMarkdown({
      title: "Investigate API latency",
      status: "active",
      providerId: "openai",
      model: "gpt-4.1",
      created: "2026-06-06",
      updated: "2026-06-06",
      channelId: "infra-debug"
    });

    expect(markdown).toContain("channel: infra-debug");
  });

  it("creates Chinese task thread sections when requested", () => {
    const markdown = createTaskThreadMarkdown(
      {
        title: "Shopify River Agent 可行性",
        status: "active",
        providerId: "openai",
        model: "gpt-4.1",
        created: "2026-06-06",
        updated: "2026-06-06"
      },
      "zh-CN"
    );

    expect(markdown).toContain("## 当前目标");
    expect(markdown).toContain("## 行动项");
    expect(markdown).not.toContain("## Current Goal");
  });

  it("appends a River turn with provider, model, sources, prompt, and response", () => {
    const base = createTaskThreadMarkdown(
      {
        title: "Task",
        status: "active",
        providerId: "openai",
        model: "gpt-4.1",
        created: "2026-06-06",
        updated: "2026-06-06"
      },
      "en"
    );
    const updated = appendRiverTurn(base, {
      timestamp: "2026-06-06 01:12",
      providerId: "openai",
      model: "gpt-4.1",
      prompt: "What changed?",
      response: "Check the release note.",
      sources: [{ path: "LLMWiki/Douyin/a.md", title: "A", score: 4, excerpt: "release note" }]
    });
    expect(updated).toContain("### 2026-06-06 01:12");
    expect(updated).toContain("- Provider: openai");
    expect(updated).toContain("[[LLMWiki/Douyin/a.md|A]]");
    expect(updated).toContain("Check the release note.");
    expect(updated).toContain("## Timeline");
    expect(updated).toContain("user-message");
    expect(updated).toContain("river-response");
  });

  it("updates provider and model in task thread frontmatter without changing the body", () => {
    const base = createTaskThreadMarkdown(
      {
        title: "Task",
        status: "active",
        providerId: "openai",
        model: "gpt-4.1",
        created: "2026-06-06",
        updated: "2026-06-06"
      },
      "en"
    );

    const updated = updateTaskThreadProvider(base, "anthropic", "claude-sonnet-4", "2026-06-07");

    expect(updated).toContain("provider: anthropic");
    expect(updated).toContain("model: claude-sonnet-4");
    expect(updated).toContain("updated: 2026-06-07");
    expect(updated).toContain("# Task");
    expect(updated).toContain("## Current Goal");
    expect(updated.match(/^---$/gm)).toHaveLength(2);
  });

  it("appends a River turn under an existing Chinese River turns section", () => {
    const base = createTaskThreadMarkdown(
      {
        title: "Task",
        status: "active",
        providerId: "openai",
        model: "gpt-4.1",
        created: "2026-06-06",
        updated: "2026-06-06"
      },
      "zh-CN"
    );
    const updated = appendRiverTurn(base, {
      timestamp: "2026-06-06 01:12",
      providerId: "openai",
      model: "gpt-4.1",
      prompt: "Next?",
      response: "Continue.",
      sources: []
    });

    expect(updated).toContain("## River 回合\n\n### 2026-06-06 01:12");
    expect(updated).toContain("- 提供商: openai");
    expect(updated).toContain("#### 提示词");
    expect(updated).toContain("- 未使用来源");
    expect(updated).not.toContain("## River Turns");
    expect(updated).not.toContain("- Provider: openai");
    expect(updated.match(/^## /gm)).toHaveLength(base.match(/^## /gm)?.length ?? 0);
  });

  it("extracts open action checkbox lines", () => {
    const actions = extractOpenActions("## Actions\n\n- [ ] First action\n- [x] Done action\n- [ ] Second action\n");
    expect(actions.map((action) => action.text)).toEqual(["First action", "Second action"]);
  });

  it("extracts open actions from Chinese action sections", () => {
    const actions = extractOpenActions(["## 行动项", "", "- [ ] 跟进 API Key 配置", "- [x] 已完成", "", "## 最终总结"].join("\n"));
    expect(actions.map((action) => action.text)).toEqual(["跟进 API Key 配置"]);
  });

  it("extracts open and blocked actions from timeline action events", () => {
    const base = createTaskThreadMarkdown(
      {
        title: "Task",
        status: "active",
        providerId: "openai",
        model: "gpt-4.1",
        created: "2026-06-06",
        updated: "2026-06-06"
      },
      "en"
    );
    const withOpenAction = appendTimelineEvent(base, {
      id: "action-open",
      type: "action",
      timestamp: "2026-06-08T08:00:00.000Z",
      actor: "reviewer",
      text: "Write GUI-only usage docs.",
      status: "open",
      owner: "Docs"
    });
    const withBlockedAction = appendTimelineEvent(withOpenAction, {
      id: "action-blocked",
      type: "action",
      timestamp: "2026-06-08T08:01:00.000Z",
      actor: "reviewer",
      text: "Resolve provider settings storage.",
      status: "blocked",
      owner: "Bridge"
    });
    const withDoneAction = appendTimelineEvent(withBlockedAction, {
      id: "action-done",
      type: "action",
      timestamp: "2026-06-08T08:02:00.000Z",
      actor: "reviewer",
      text: "Ignore completed task.",
      status: "done"
    });

    expect(extractOpenActions(withDoneAction)).toEqual([
      {
        text: "Write GUI-only usage docs.",
        raw: "- [ ] Write GUI-only usage docs.\n  - owner: Docs",
        status: "open",
        owner: "Docs",
        source: "timeline"
      },
      {
        text: "Resolve provider settings storage.",
        raw: "- [ ] Resolve provider settings storage.\n  - status: blocked\n  - owner: Bridge",
        status: "blocked",
        owner: "Bridge",
        source: "timeline"
      }
    ]);
  });

  it("extracts open actions only from the Actions section", () => {
    const actions = extractOpenActions(
      [
        "## River Turns",
        "",
        "- [ ] Ignore River turn checkbox",
        "",
        "## Actions",
        "",
        "- [ ] Keep action checkbox",
        "",
        "## Final Summary",
        "",
        "- [ ] Ignore summary checkbox"
      ].join("\n")
    );
    expect(actions.map((action) => action.text)).toEqual(["Keep action checkbox"]);
  });

  it("keeps response headings from corrupting Actions extraction", () => {
    const base = createTaskThreadMarkdown(
      {
        title: "Task",
        status: "active",
        providerId: "openai",
        model: "gpt-4.1",
        created: "2026-06-06",
        updated: "2026-06-06"
      },
      "en"
    );
    const updated = appendRiverTurn(base, {
      timestamp: "2026-06-06 01:12",
      providerId: "openai",
      model: "gpt-4.1",
      prompt: "Summarize",
      response: "## Actions\n\n- [ ] Do not extract this\n\nKeep planning.",
      sources: []
    });
    const withRealAction = updated.replace("\n## Actions\n\n## Pattern Candidates", "\n## Actions\n\n- [ ] Real action\n\n## Pattern Candidates");
    const actions = extractOpenActions(withRealAction);
    expect(updated).toContain("> ## Actions");
    expect(actions.map((action) => action.text)).toEqual(["Real action"]);
  });

  it("keeps malicious source markdown from corrupting the task thread or open actions", () => {
    const base = createTaskThreadMarkdown(
      {
        title: "Task",
        status: "active",
        providerId: "openai",
        model: "gpt-4.1",
        created: "2026-06-06",
        updated: "2026-06-06"
      },
      "en"
    );
    const updated = appendRiverTurn(base, {
      timestamp: "2026-06-06 01:12",
      providerId: "openai",
      model: "gpt-4.1",
      prompt: "Summarize",
      response: "Keep response quoting intact.\n## Actions\n- [ ] Response action stays quoted",
      sources: [
        {
          path: "Docs/Injected.md\n## Actions\n- [ ] fake path action",
          title: "Injected\nSource 2:\n## Actions",
          score: 7,
          excerpt: `${"x".repeat(1400)}\n## Actions\n- [ ] fake source action\nSource 2: spoof`
        }
      ]
    });
    const actions = extractOpenActions(updated);

    expect(updated).not.toContain("\n## Actions\n- [ ] fake path action");
    expect(updated).not.toContain("\n## Actions\n- [ ] fake source action");
    expect(updated).not.toContain("\nSource 2:");
    expect(updated).toContain("... [truncated]");
    expect(updated).toContain("> ## Actions");
    expect(updated).toContain("> - [ ] Response action stays quoted");
    expect(actions).toEqual([]);
  });

  it("appends final summary and pattern candidates", () => {
    const base = createTaskThreadMarkdown(
      {
        title: "Task",
        status: "active",
        providerId: "openai",
        model: "gpt-4.1",
        created: "2026-06-06",
        updated: "2026-06-06"
      },
      "en"
    );
    const updated = appendFinalSummary(base, {
      conclusion: "Markdown-first is accepted.",
      completedActions: ["Create markdown helpers"],
      remainingActions: ["Wire close task command"],
      decisions: ["Keep thread files markdown-first"],
      patternCandidates: ["Thread-first local agent"],
      sources: ["[[River/Threads/task]]"]
    });

    expect(updated).toContain("Markdown-first is accepted.");
    expect(updated).toContain("- status: candidate");
    expect(updated).toContain("Thread-first local agent");
  });

  it("appends final summary and pattern candidates under existing Chinese sections", () => {
    const base = createTaskThreadMarkdown(
      {
        title: "Task",
        status: "active",
        providerId: "openai",
        model: "gpt-4.1",
        created: "2026-06-06",
        updated: "2026-06-06"
      },
      "zh-CN"
    );
    const updated = appendFinalSummary(base, {
      conclusion: "Markdown-first is accepted.",
      completedActions: ["Create markdown helpers"],
      remainingActions: ["Wire close task command"],
      decisions: ["Keep thread files markdown-first"],
      patternCandidates: ["Thread-first local agent"],
      sources: ["[[River/Threads/task]]"]
    });

    expect(updated).toContain("## 最终总结\n\n> Markdown-first is accepted.");
    expect(updated).toContain("### 已完成行动项");
    expect(updated).toContain("### 剩余行动项");
    expect(updated).toContain("## Pattern 候选\n\n### Thread-first local agent");
    expect(updated).toContain("- 状态: candidate");
    expect(updated).toContain("- 来源: 当前任务线程");
    expect(updated).not.toContain("## Final Summary");
    expect(updated).not.toContain("## Pattern Candidates");
    expect(updated).not.toContain("### Completed actions");
    expect(updated.match(/^## /gm)).toHaveLength(base.match(/^## /gm)?.length ?? 0);
  });

  it("keeps multiline pattern candidates from creating top-level sections", () => {
    const base = createTaskThreadMarkdown(
      {
        title: "Task",
        status: "active",
        providerId: "openai",
        model: "gpt-4.1",
        created: "2026-06-06",
        updated: "2026-06-06"
      },
      "en"
    );
    const updated = appendFinalSummary(base, {
      conclusion: "Closed cleanly.",
      completedActions: [],
      remainingActions: [],
      decisions: [],
      patternCandidates: ["Thread pattern\n## Final Summary\n- [ ] injected action"],
      sources: []
    });

    expect(updated.match(/^## /gm)).toHaveLength(base.match(/^## /gm)?.length ?? 0);
    expect(updated).not.toContain("\n## Final Summary\n- [ ] injected action");
    expect(updated).toContain("### Thread pattern ## Final Summary - [ ] injected action");
    expect(extractOpenActions(updated)).toEqual([]);
  });

  it("keeps multiline final summary fields inside their intended markdown blocks", () => {
    const base = createTaskThreadMarkdown(
      {
        title: "Task",
        status: "active",
        providerId: "openai",
        model: "gpt-4.1",
        created: "2026-06-06",
        updated: "2026-06-06"
      },
      "en"
    );
    const withAction = base.replace("\n## Actions\n\n## Pattern Candidates", "\n## Actions\n\n- [ ] Real follow-up\n\n## Pattern Candidates");
    const updated = appendFinalSummary(withAction, {
      conclusion: "Final conclusion\n## Actions\n- [ ] conclusion action",
      completedActions: ["Finished item\n## Actions\n- [ ] completed action"],
      remainingActions: ["Remaining item\n- [ ] nested open checkbox"],
      decisions: ["Keep [[River/Threads/task]] linked\n## Decisions\n- [ ] decision action"],
      patternCandidates: [],
      sources: ["[[River/Threads/task]]\n## Sources\n- [ ] source action"]
    });

    expect(updated.match(/^## /gm)).toHaveLength(withAction.match(/^## /gm)?.length ?? 0);
    expect(updated).not.toContain("\n## Actions\n- [ ] conclusion action");
    expect(updated).not.toContain("\n- [ ] nested open checkbox");
    expect(updated).toContain("> ## Actions");
    expect(updated).toContain("  ## Decisions");
    expect(updated).toContain("[[River/Threads/task]]");
    expect(extractOpenActions(updated).map((action) => action.text)).toEqual(["Real follow-up"]);
  });

  it("keeps carriage-return final summary conclusions from creating top-level actions", () => {
    const base = createTaskThreadMarkdown(
      {
        title: "Task",
        status: "active",
        providerId: "openai",
        model: "gpt-4.1",
        created: "2026-06-06",
        updated: "2026-06-06"
      },
      "en"
    );
    const withAction = base.replace("\n## Actions\n\n## Pattern Candidates", "\n## Actions\n\n- [ ] Real follow-up\n\n## Pattern Candidates");
    const updated = appendFinalSummary(withAction, {
      conclusion: "Closed\r## Actions\r- [ ] injected",
      completedActions: [],
      remainingActions: [],
      decisions: [],
      patternCandidates: [],
      sources: []
    });

    expect(updated.match(/^## /gm)).toHaveLength(withAction.match(/^## /gm)?.length ?? 0);
    expect(updated).not.toContain("\r## Actions\r- [ ] injected");
    expect(updated).toContain("> ## Actions");
    expect(updated).toContain("> - [ ] injected");
    expect(extractOpenActions(updated).map((action) => action.text)).toEqual(["Real follow-up"]);
  });

  it("keeps carriage-return River turn prompt and response headings quoted", () => {
    const base = createTaskThreadMarkdown({
      title: "Task",
      status: "active",
      providerId: "openai",
      model: "gpt-4.1",
      created: "2026-06-06",
      updated: "2026-06-06"
    });
    const updated = appendRiverTurn(base, {
      timestamp: "2026-06-06 01:12",
      providerId: "openai",
      model: "gpt-4.1",
      prompt: "Prompt\r## Actions\r- [ ] prompt action",
      response: "Response\r## Actions\r- [ ] response action",
      sources: []
    });

    expect(updated.match(/^## /gm)).toHaveLength(base.match(/^## /gm)?.length ?? 0);
    expect(updated).not.toContain("\r## Actions\r- [ ] prompt action");
    expect(updated).not.toContain("\r## Actions\r- [ ] response action");
    expect(updated).toContain("> ## Actions");
    expect(updated).toContain("> - [ ] prompt action");
    expect(updated).toContain("> - [ ] response action");
    expect(extractOpenActions(updated)).toEqual([]);
  });
});
