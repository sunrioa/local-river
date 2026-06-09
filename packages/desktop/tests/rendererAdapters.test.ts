import { describe, expect, it, vi } from "vitest";
import type { BridgeStatus } from "../../gui/src/bridgeClient";
import { createDesktopRendererAdapters, loadDesktopRendererAdapters } from "../src/rendererAdapters";
import type { LocalRiverDesktopApi } from "../src/preloadContract";

describe("createDesktopRendererAdapters", () => {
  it("maps preload API methods to GUI adapters", async () => {
    const api = fakeApi();
    const adapters = createDesktopRendererAdapters(api);

    const vault = await adapters.vaultStore.pickVault("River");
    const status = await adapters.riverClient.getStatus("http://127.0.0.1:8787");
    const answer = await adapters.riverClient.ask({
      bridgeUrl: "http://127.0.0.1:8787",
      providerId: "openai",
      messages: [{ role: "user", content: "Hello" }]
    });
    const correction = await adapters.riverClient.sendAgentCorrection({
      bridgeUrl: "http://127.0.0.1:8787",
      sessionId: "session-codex",
      message: "Pause for review."
    });
    const launched = await adapters.riverClient.launchAgentSession({
      bridgeUrl: "http://127.0.0.1:8787",
      agentType: "codex",
      repo: "repo",
      worktree: "C:/repo",
      threadId: "River/Threads/task.md"
    });
    const timeline = await adapters.riverClient.appendTimelineEvent({
      bridgeUrl: "http://127.0.0.1:8787",
      threadId: "River/Threads/task.md",
      event: {
        id: "decision-1",
        type: "decision",
        timestamp: "2026-06-08T08:45:00.000Z",
        actor: "lead",
        topic: "GUI-only",
        decision: "Use GUI as the main shell.",
        status: "accepted"
      }
    });
    const providerSettings = await adapters.riverClient.getProviderSettings("http://127.0.0.1:8787");
    const candidates = await adapters.riverClient.getPatternCandidates("http://127.0.0.1:8787");
    const approved = await adapters.riverClient.getApprovedPatterns("http://127.0.0.1:8787");
    const managedBridge = await adapters.riverClient.startManagedBridge?.({ bridgeUrl: "http://127.0.0.1:8787" });
    const providerTest = await adapters.riverClient.testProvider({
      bridgeUrl: "http://127.0.0.1:8787",
      providerId: "openai"
    });

    expect(vault.handle).toBe("C:/Vault");
    expect(status.defaultProviderId).toBe("openai");
    expect(answer.text).toBe("Answer");
    expect(correction.correction.sessionId).toBe("session-codex");
    expect(launched.managed.session.id).toBe("session-launched");
    expect(timeline.event.type).toBe("decision");
    expect(providerSettings.providers[0]?.hasApiKey).toBe(true);
    expect(candidates.candidates[0]?.title).toBe("Reusable review loop");
    expect(approved.patterns).toEqual([]);
    expect(managedBridge?.running).toBe(true);
    expect(providerTest.sample).toBe("ok");
    expect(api.vault.pickVault).toHaveBeenCalledWith("River");
    expect(api.river.ask).toHaveBeenCalledWith({
      bridgeUrl: "http://127.0.0.1:8787",
      providerId: "openai",
      messages: [{ role: "user", content: "Hello" }]
    });
  });

  it("adapts GUI settings storage writes to the preload settings API", () => {
    const api = fakeApi();
    const adapters = createDesktopRendererAdapters(api);

    adapters.settingsStorage.setItem("local-river:gui-settings", JSON.stringify({ bridgeUrl: "http://localhost:8787", vaultPath: "C:/Vault" }));

    expect(adapters.settingsStorage.getItem("local-river:gui-settings")).toBe(JSON.stringify({ bridgeUrl: "http://localhost:8787", vaultPath: "C:/Vault" }));
    expect(api.settings.write).toHaveBeenCalledWith({ bridgeUrl: "http://localhost:8787", vaultPath: "C:/Vault" });
  });

  it("loads initial GUI settings from the preload settings API", async () => {
    const api = fakeApi();

    const adapters = await loadDesktopRendererAdapters(api);

    expect(adapters.settingsStorage.getItem("local-river:gui-settings")).toBe(JSON.stringify({ bridgeUrl: "http://127.0.0.1:8787" }));
    expect(api.settings.read).toHaveBeenCalled();
  });
});

function fakeApi(): LocalRiverDesktopApi {
  return {
    settings: {
      read: vi.fn(async () => ({ bridgeUrl: "http://127.0.0.1:8787" })),
      write: vi.fn(async (settings) => settings)
    },
    vault: {
      canPickVault: vi.fn(async () => true),
      pickVault: vi.fn(async () => ({ handle: "C:/Vault", index: { vaultPath: "Vault", riverRoot: "River", threads: [], notes: [] } })),
      reloadVault: vi.fn(async () => ({ vaultPath: "Vault", riverRoot: "River", threads: [], notes: [] })),
      createTaskThread: vi.fn(async () => "River/Threads/task.md")
    },
    bridge: {
      getStatus: vi.fn(async () => ({ available: true, running: false, bridgeUrl: "http://127.0.0.1:8787" })),
      start: vi.fn(async (input) => ({ available: true, running: true, bridgeUrl: input.bridgeUrl ?? "http://127.0.0.1:8787" })),
      stop: vi.fn(async () => ({ available: true, running: false, bridgeUrl: "http://127.0.0.1:8787" }))
    },
    river: {
      getStatus: vi.fn(async () => testBridgeStatus()),
      ask: vi.fn(async () => ({ text: "Answer", providerId: "openai", model: "gpt-4.1", sources: [] })),
      sendAgentCorrection: vi.fn(async (input) => ({
        ok: true as const,
        correction: {
          id: "correction-1",
          sessionId: input.sessionId,
          mode: input.mode ?? "inject-next-turn",
          reviewer: input.reviewer ?? "reviewer",
          message: input.message,
          createdAt: "2026-06-08T08:45:00.000Z",
          status: "queued"
        }
      })),
      launchAgentSession: vi.fn(async (input) => ({
        ok: true as const,
        managed: {
          session: {
            id: input.id ?? "session-launched",
            status: "running",
            user: "local-user",
            device: "local-device",
            repo: input.repo,
            branch: input.branch ?? "",
            worktree: input.worktree,
            agent: { type: input.agentType, label: "Codex" },
            startedAt: "2026-06-08T08:45:00.000Z",
            updatedAt: "2026-06-08T08:45:00.000Z",
            threadId: input.threadId
          },
          command: input.command ?? "codex",
          args: input.args ?? [],
          transport: "pty" as const,
          injectionSupported: true,
          startedAt: "2026-06-08T08:45:00.000Z"
        }
      })),
      getAgentRuntimeSnapshot: vi.fn(async (_bridgeUrl, sessionId) => fakeSnapshot(sessionId)),
      appendTimelineEvent: vi.fn(async (input) => ({
        ok: true as const,
        threadId: input.threadId,
        event: input.event
      })),
      getPatternCandidates: vi.fn(async () => ({
        ok: true as const,
        blockedChannels: [],
        candidates: [
          {
            title: "Reusable review loop",
            sourceThread: "River/Threads/review-loop.md",
            evidence: "Pause, review, inject.",
            status: "candidate" as const
          }
        ]
      })),
      getApprovedPatterns: vi.fn(async () => ({
        ok: true as const,
        patterns: []
      })),
      approvePattern: vi.fn(async (input) => ({
        ok: true as const,
        pattern: {
          id: "reusable-review-loop",
          title: input.title,
          sourceThread: input.sourceThread,
          evidence: input.evidence,
          approvedBy: input.approvedBy ?? "reviewer",
          approvedAt: "2026-06-08T08:45:00.000Z"
        }
      })),
      getProviderSettings: vi.fn(async () => ({
        ok: true as const,
        defaultProviderId: "openai",
        writable: true,
        providers: [{ id: "openai", type: "openai-compatible" as const, name: "OpenAI", defaultModel: "gpt-4.1", hasApiKey: true }]
      })),
      saveProviders: vi.fn(async (input) => ({
        ok: true as const,
        defaultProviderId: input.defaultProviderId,
        providers: input.providers.map((provider: (typeof input.providers)[number]) => ({
          id: provider.id,
          type: provider.type,
          name: provider.name,
          defaultModel: provider.defaultModel,
          ...(provider.baseUrl ? { baseUrl: provider.baseUrl } : {}),
          hasApiKey: provider.apiKey.length > 0
        })),
        persisted: true
      })),
      testProvider: vi.fn(async (input) => ({
        ok: true as const,
        providerId: input.providerId ?? input.profile?.id ?? "openai",
        model: input.model ?? input.profile?.defaultModel ?? "gpt-4.1",
        latencyMs: 1,
        sample: "ok"
      }))
    }
  };
}

function fakeSnapshot(sessionId: string) {
  return {
    ok: true as const,
    snapshot: {
      session: {
        id: sessionId,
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
      output: [],
      managed: true,
      changedFiles: [],
      gitDiff: "",
      testResult: "unknown" as const,
      testSummary: "No test result reported yet.",
      collectedAt: "2026-06-08T08:45:00.000Z"
    }
  };
}

function testBridgeStatus(): BridgeStatus {
  return {
    ok: true,
    defaultProviderId: "openai",
    providers: [{ id: "openai", type: "openai-compatible", name: "OpenAI", defaultModel: "gpt-4.1" }]
  };
}
