import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RiverGuiApp } from "../src/App";

describe("RiverGuiApp", () => {
  it("renders the core River lanes for the selected task", () => {
    const html = renderToString(<RiverGuiApp />);

    expect(html).toContain("Provider routing");
    expect(html).toContain("Context");
    expect(html).toContain("Patterns");
    expect(html).toContain("Agent sessions");
    expect(html).toContain("Ask River");
  });

  it("renders Chinese labels when the GUI language is Chinese", () => {
    const html = renderToString(<RiverGuiApp initialLanguage="zh-CN" />);

    expect(html).toContain("任务");
    expect(html).toContain("Pattern");
    expect(html).toContain("加载 Vault");
    expect(html).toContain("询问 River");
  });

  it("renders bridge provider and model controls when bridge status is available", () => {
    const html = renderToString(
      <RiverGuiApp
        initialBridgeStatus={{
          ok: true,
          defaultProviderId: "openai",
          providers: [{ id: "openai", type: "openai-compatible", name: "OpenAI", defaultModel: "gpt-4.1" }],
          agentSessions: [
            {
              id: "session-codex",
              status: "running",
              user: "elaina",
              device: "laptop-01",
              repo: "obsidian-local-river",
              branch: "codex/obsidian-local-river",
              worktree: "C:/repo",
              agent: { type: "codex", label: "Codex" },
              startedAt: "2026-06-08T08:00:00.000Z",
              updatedAt: "2026-06-08T08:30:00.000Z",
              threadId: "River/Threads/task.md",
              pid: 1234,
              transport: "pty",
              injectionSupported: true,
              changedFiles: ["src/App.tsx"],
              testResult: "passed"
            }
          ]
        }}
      />
    );

    expect(html).toContain("Bridge online");
    expect(html).toContain("gpt-4.1");
    expect(html).toContain("Send correction");
    expect(html).toContain("pty");
  });
});
