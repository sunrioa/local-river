import { describe, expect, it, vi } from "vitest";
import { createBridgeHttpRiverClient } from "../src/guiRiverClient";

describe("createBridgeHttpRiverClient", () => {
  it("reads bridge status through the HTTP bridge client", async () => {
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
    const client = createBridgeHttpRiverClient(fetchImpl);

    const status = await client.getStatus("http://127.0.0.1:8787");

    expect(status.defaultProviderId).toBe("openai");
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/bridge/status", {
      method: "GET",
      headers: { "Content-Type": "application/json" }
    });
  });

  it("sends Ask River requests through the HTTP bridge client", async () => {
    const sources = [{ path: "A.md", title: "A", score: 5, excerpt: "Use task context." }];
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ text: "Bridge answer", providerId: "openai", model: "gpt-4.1", sources })
    });
    const client = createBridgeHttpRiverClient(fetchImpl);

    const response = await client.ask({
      bridgeUrl: "http://127.0.0.1:8787",
      providerId: "openai",
      model: "gpt-4.1",
      threadMarkdown: "# Task",
      prompt: "What next?",
      sources
    });

    expect(response.text).toBe("Bridge answer");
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

  it("sends agent corrections through the HTTP bridge client", async () => {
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
            message: "Pause.",
            createdAt: "2026-06-08T08:45:00.000Z",
            status: "queued"
          }
        })
    });
    const client = createBridgeHttpRiverClient(fetchImpl);

    const response = await client.sendAgentCorrection({
      bridgeUrl: "http://127.0.0.1:8787",
      sessionId: "session-codex",
      message: "Pause."
    });

    expect(response.correction.sessionId).toBe("session-codex");
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/agent-sessions/session-codex/corrections", expect.any(Object));
  });

  it("launches managed agent sessions through the HTTP bridge client", async () => {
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
            startedAt: "2026-06-08T08:45:00.000Z"
          }
        })
    });
    const client = createBridgeHttpRiverClient(fetchImpl);

    const response = await client.launchAgentSession({
      bridgeUrl: "http://127.0.0.1:8787",
      agentType: "codex",
      repo: "repo",
      worktree: "C:/repo",
      threadId: "River/Threads/task.md"
    });

    expect(response.managed.session.id).toBe("session-launched");
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/agent-sessions/launch", expect.any(Object));
  });

  it("appends timeline events through the HTTP bridge client", async () => {
    const event = {
      id: "action-1",
      type: "action" as const,
      timestamp: "2026-06-08T08:00:00.000Z",
      actor: "reviewer",
      text: "Document GUI usage.",
      status: "open" as const,
      owner: "Docs"
    };
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ ok: true, threadId: "River/Threads/task.md", event })
    });
    const client = createBridgeHttpRiverClient(fetchImpl);

    const response = await client.appendTimelineEvent({
      bridgeUrl: "http://127.0.0.1:8787",
      threadId: "River/Threads/task.md",
      event
    });

    expect(response.threadId).toBe("River/Threads/task.md");
    expect(fetchImpl).toHaveBeenCalledWith("http://127.0.0.1:8787/v1/threads/timeline", expect.any(Object));
  });

  it("manages pattern candidates through the HTTP bridge client", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            ok: true,
            blockedChannels: [],
            candidates: [
              {
                title: "Reusable review loop",
                sourceThread: "River/Threads/review-loop.md",
                evidence: "Pause, review, then inject correction.",
                status: "candidate"
              }
            ]
          })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ ok: true, patterns: [] })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            ok: true,
            pattern: {
              id: "reusable-review-loop",
              title: "Reusable review loop",
              sourceThread: "River/Threads/review-loop.md",
              evidence: "Pause, review, then inject correction.",
              approvedBy: "reviewer",
              approvedAt: "2026-06-08T08:00:00.000Z"
            }
          })
      });
    const client = createBridgeHttpRiverClient(fetchImpl);

    const candidates = await client.getPatternCandidates("http://127.0.0.1:8787");
    const approved = await client.getApprovedPatterns("http://127.0.0.1:8787");
    const approval = await client.approvePattern({
      bridgeUrl: "http://127.0.0.1:8787",
      title: "Reusable review loop",
      sourceThread: "River/Threads/review-loop.md",
      evidence: "Pause, review, then inject correction."
    });

    expect(candidates.candidates[0]?.title).toBe("Reusable review loop");
    expect(approved.patterns).toEqual([]);
    expect(approval.pattern.id).toBe("reusable-review-loop");
    expect(fetchImpl).toHaveBeenNthCalledWith(1, "http://127.0.0.1:8787/v1/patterns/candidates", expect.any(Object));
    expect(fetchImpl).toHaveBeenNthCalledWith(2, "http://127.0.0.1:8787/v1/patterns/approved", expect.any(Object));
    expect(fetchImpl).toHaveBeenNthCalledWith(3, "http://127.0.0.1:8787/v1/patterns/approved", expect.any(Object));
  });

  it("manages provider settings through the HTTP bridge client", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            ok: true,
            defaultProviderId: "openai",
            writable: true,
            providers: [{ id: "openai", type: "openai-compatible", name: "OpenAI", defaultModel: "gpt-4.1", hasApiKey: true }]
          })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ ok: true, defaultProviderId: "openai", providers: [], persisted: true })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ ok: true, providerId: "openai", model: "gpt-4.1", latencyMs: 12, sample: "ok" })
      });
    const client = createBridgeHttpRiverClient(fetchImpl);

    const settings = await client.getProviderSettings("http://127.0.0.1:8787");
    const saved = await client.saveProviders({
      bridgeUrl: "http://127.0.0.1:8787",
      defaultProviderId: "openai",
      providers: [{ id: "openai", type: "openai-compatible", name: "OpenAI", apiKey: "sk-test", defaultModel: "gpt-4.1" }]
    });
    const test = await client.testProvider({
      bridgeUrl: "http://127.0.0.1:8787",
      providerId: "openai"
    });

    expect(settings.providers[0]?.hasApiKey).toBe(true);
    expect(saved.persisted).toBe(true);
    expect(test.latencyMs).toBe(12);
    expect(fetchImpl).toHaveBeenNthCalledWith(1, "http://127.0.0.1:8787/v1/providers", expect.any(Object));
    expect(fetchImpl).toHaveBeenNthCalledWith(2, "http://127.0.0.1:8787/v1/providers", expect.any(Object));
    expect(fetchImpl).toHaveBeenNthCalledWith(3, "http://127.0.0.1:8787/v1/providers/test", expect.any(Object));
  });
});
