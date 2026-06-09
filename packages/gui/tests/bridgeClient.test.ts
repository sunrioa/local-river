import { describe, expect, it, vi } from "vitest";
import {
  appendTimelineEventViaBridge,
  askRiverViaBridge,
  approvePatternViaBridge,
  getApprovedPatternsViaBridge,
  getAgentRuntimeSnapshotViaBridge,
  getBridgeStatus,
  getPatternCandidatesViaBridge,
  getProviderSettingsViaBridge,
  launchAgentSessionViaBridge,
  saveProvidersViaBridge,
  sendAgentCorrectionViaBridge,
  testProviderViaBridge
} from "../src/bridgeClient";

describe("askRiverViaBridge", () => {
  it("posts Ask River requests to the local bridge", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ text: "Bridge answer", providerId: "openai", model: "gpt-4.1", sources: [] })
    });

    const response = await askRiverViaBridge(
      {
        bridgeUrl: "http://127.0.0.1:8787",
        providerId: "openai",
        model: "gpt-4.1",
        messages: [{ role: "user", content: "Hello" }]
      },
      fetchImpl
    );

    expect(response.text).toBe("Bridge answer");
    expect(response.sources).toEqual([]);
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/river/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        providerId: "openai",
        model: "gpt-4.1",
        messages: [{ role: "user", content: "Hello" }]
      })
    });
  });

  it("posts structured task context to the local bridge", async () => {
    const sources = [{ path: "River/Decisions.md", title: "Decisions", score: 8, excerpt: "Keep Markdown-first." }];
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ text: "Context answer", providerId: "openai", model: "gpt-4.1", sources })
    });

    const response = await askRiverViaBridge(
      {
        bridgeUrl: "http://127.0.0.1:8787/",
        providerId: "openai",
        model: "gpt-4.1",
        threadMarkdown: "# Task",
        prompt: "What next?",
        sources
      },
      fetchImpl
    );

    expect(response.sources).toEqual(sources);
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/river/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        providerId: "openai",
        model: "gpt-4.1",
        threadMarkdown: "# Task",
        prompt: "What next?",
        sources
      })
    });
  });
});

describe("getBridgeStatus", () => {
  it("reads public Provider summaries from the local bridge", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          ok: true,
          defaultProviderId: "openai",
          providers: [{ id: "openai", type: "openai-compatible", name: "OpenAI", defaultModel: "gpt-4.1" }]
        })
    });

    const status = await getBridgeStatus("http://127.0.0.1:8787", fetchImpl);

    expect(status.providers[0]?.name).toBe("OpenAI");
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/bridge/status", {
      method: "GET",
      headers: { "Content-Type": "application/json" }
    });
  });
});

describe("sendAgentCorrectionViaBridge", () => {
  it("queues reviewer corrections for a bridge agent session", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          ok: true,
          correction: {
            id: "correction-1",
            sessionId: "session-codex",
            mode: "inject-next-turn",
            reviewer: "reviewer",
            message: "Pause before editing config.",
            createdAt: "2026-06-08T08:45:00.000Z",
            status: "queued"
          }
        })
    });

    const response = await sendAgentCorrectionViaBridge(
      {
        bridgeUrl: "http://127.0.0.1:8787/",
        sessionId: "session-codex",
        message: "Pause before editing config."
      },
      fetchImpl
    );

    expect(response.correction.sessionId).toBe("session-codex");
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/agent-sessions/session-codex/corrections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Pause before editing config."
      })
    });
  });
});

describe("launchAgentSessionViaBridge", () => {
  it("launches managed agent sessions through the local bridge", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          ok: true,
          managed: {
            session: {
              id: "session-launched",
              status: "running",
              user: "local-user",
              device: "local-device",
              repo: "repo",
              branch: "",
              worktree: "C:/repo",
              agent: { type: "codex", label: "Codex" },
              startedAt: "2026-06-08T08:45:00.000Z",
              updatedAt: "2026-06-08T08:45:00.000Z",
              threadId: "River/Threads/task.md"
            },
            command: "codex",
            args: [],
            transport: "pty",
            injectionSupported: true,
            startedAt: "2026-06-08T08:45:00.000Z"
          }
        })
    });

    const response = await launchAgentSessionViaBridge(
      {
        bridgeUrl: "http://127.0.0.1:8787/",
        agentType: "codex",
        command: "codex",
        repo: "repo",
        worktree: "C:/repo",
        threadId: "River/Threads/task.md",
        transport: "auto"
      },
      fetchImpl
    );

    expect(response.managed.session.id).toBe("session-launched");
    expect(response.managed.transport).toBe("pty");
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/agent-sessions/launch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agentType: "codex",
        command: "codex",
        repo: "repo",
        worktree: "C:/repo",
        threadId: "River/Threads/task.md",
        transport: "auto"
      })
    });
  });
});

describe("getAgentRuntimeSnapshotViaBridge", () => {
  it("reads agent runtime snapshots from the local bridge", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          ok: true,
          snapshot: {
            session: {
              id: "session-codex",
              status: "running",
              user: "local-user",
              device: "local-device",
              repo: "repo",
              branch: "",
              worktree: "C:/repo",
              agent: { type: "codex", label: "Codex" },
              startedAt: "2026-06-08T08:45:00.000Z",
              updatedAt: "2026-06-08T08:45:00.000Z",
              threadId: "River/Threads/task.md"
            },
            output: [{ stream: "terminal", text: "ready", timestamp: "2026-06-08T08:45:00.000Z" }],
            managed: true,
            changedFiles: ["src/App.tsx"],
            gitDiff: "src/App.tsx | 2 +-",
            testResult: "passed",
            testSummary: "npm test passed",
            collectedAt: "2026-06-08T08:45:00.000Z"
          }
        })
    });

    const response = await getAgentRuntimeSnapshotViaBridge("http://127.0.0.1:8787/", "session-codex", fetchImpl);

    expect(response.snapshot.output[0]?.text).toBe("ready");
    expect(response.snapshot.changedFiles).toEqual(["src/App.tsx"]);
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/agent-sessions/session-codex/snapshot", {
      method: "GET",
      headers: { "Content-Type": "application/json" }
    });
  });
});

describe("appendTimelineEventViaBridge", () => {
  it("posts timeline events to the local bridge", async () => {
    const event = {
      id: "decision-1",
      type: "decision" as const,
      timestamp: "2026-06-08T08:00:00.000Z",
      actor: "lead",
      topic: "GUI-only",
      decision: "Use GUI as the main shell.",
      status: "accepted" as const
    };
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ ok: true, threadId: "River/Threads/task.md", event })
    });

    const response = await appendTimelineEventViaBridge(
      {
        bridgeUrl: "http://127.0.0.1:8787/",
        threadId: "River/Threads/task.md",
        event
      },
      fetchImpl
    );

    expect(response.event.type).toBe("decision");
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/threads/timeline", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        threadId: "River/Threads/task.md",
        event
      })
    });
  });
});

describe("pattern bridge helpers", () => {
  it("reads pattern candidates from the local bridge", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          ok: true,
          blockedChannels: ["hr-private"],
          candidates: [
            {
              title: "Keep agent corrections public",
              sourceThread: "River/Threads/agent-review.md",
              evidence: "Reviewer corrections should stay in the thread.",
              status: "candidate"
            }
          ]
        })
    });

    const response = await getPatternCandidatesViaBridge("http://127.0.0.1:8787/", fetchImpl, "token");

    expect(response.blockedChannels).toEqual(["hr-private"]);
    expect(response.candidates[0]?.title).toBe("Keep agent corrections public");
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/patterns/candidates", {
      method: "GET",
      headers: { "Content-Type": "application/json", Authorization: "Bearer token" }
    });
  });

  it("reads approved patterns from the local bridge", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          ok: true,
          patterns: [
            {
              id: "public-agent-corrections",
              title: "Public agent corrections",
              sourceThread: "River/Threads/agent-review.md",
              evidence: "Corrections need shared visibility.",
              approvedBy: "reviewer",
              approvedAt: "2026-06-08T08:00:00.000Z",
              path: "River/Patterns/approved/public-agent-corrections.md"
            }
          ]
        })
    });

    const response = await getApprovedPatternsViaBridge("http://127.0.0.1:8787/", fetchImpl);

    expect(response.patterns[0]?.path).toBe("River/Patterns/approved/public-agent-corrections.md");
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/patterns/approved", {
      method: "GET",
      headers: { "Content-Type": "application/json" }
    });
  });

  it("approves pattern candidates through the local bridge", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          ok: true,
          pattern: {
            id: "public-agent-corrections",
            title: "Public agent corrections",
            sourceThread: "River/Threads/agent-review.md",
            evidence: "Corrections need shared visibility.",
            approvedBy: "lead",
            approvedAt: "2026-06-08T08:00:00.000Z",
            path: "River/Patterns/approved/public-agent-corrections.md"
          }
        })
    });

    const response = await approvePatternViaBridge(
      {
        bridgeUrl: "http://127.0.0.1:8787/",
        title: "Public agent corrections",
        sourceThread: "River/Threads/agent-review.md",
        evidence: "Corrections need shared visibility.",
        approvedBy: "lead"
      },
      fetchImpl
    );

    expect(response.pattern.approvedBy).toBe("lead");
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/patterns/approved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Public agent corrections",
        sourceThread: "River/Threads/agent-review.md",
        evidence: "Corrections need shared visibility.",
        approvedBy: "lead"
      })
    });
  });
});

describe("provider settings bridge helpers", () => {
  it("reads masked provider settings from the local bridge", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          ok: true,
          defaultProviderId: "openai",
          writable: true,
          providers: [
            {
              id: "openai",
              type: "openai-compatible",
              name: "OpenAI",
              defaultModel: "gpt-4.1",
              hasApiKey: true,
              apiKeyPreview: "sk-p...1234"
            }
          ]
        })
    });

    const response = await getProviderSettingsViaBridge("http://127.0.0.1:8787/", fetchImpl, "token");

    expect(response.providers[0]?.hasApiKey).toBe(true);
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/providers", {
      method: "GET",
      headers: { "Content-Type": "application/json", Authorization: "Bearer token" }
    });
  });

  it("saves provider settings to the local bridge", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ ok: true, defaultProviderId: "openai", providers: [], persisted: true })
    });

    await saveProvidersViaBridge(
      {
        bridgeUrl: "http://127.0.0.1:8787/",
        defaultProviderId: "openai",
        providers: [
          {
            id: "openai",
            type: "openai-compatible",
            name: "OpenAI",
            apiKey: "sk-test",
            defaultModel: "gpt-4.1"
          }
        ]
      },
      fetchImpl
    );

    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/providers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        defaultProviderId: "openai",
        providers: [
          {
            id: "openai",
            type: "openai-compatible",
            name: "OpenAI",
            apiKey: "sk-test",
            defaultModel: "gpt-4.1"
          }
        ]
      })
    });
  });

  it("tests provider profiles through the local bridge", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ ok: true, providerId: "openai", model: "gpt-4.1", latencyMs: 42, sample: "River provider test ok" })
    });

    const response = await testProviderViaBridge(
      {
        bridgeUrl: "http://127.0.0.1:8787",
        profile: {
          id: "openai",
          type: "openai-compatible",
          name: "OpenAI",
          apiKey: "sk-test",
          defaultModel: "gpt-4.1"
        }
      },
      fetchImpl
    );

    expect(response.latencyMs).toBe(42);
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/providers/test", expect.any(Object));
  });
});
