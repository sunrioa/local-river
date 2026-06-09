import { describe, expect, it, vi } from "vitest";
import { loadDesktopGuiProps } from "../src/desktopBootstrap";
import type { LocalRiverDesktopApi } from "../../desktop/src/preloadContract";

describe("loadDesktopGuiProps", () => {
  it("returns empty props when no desktop preload API is present", async () => {
    await expect(loadDesktopGuiProps({})).resolves.toEqual({});
  });

  it("returns GUI adapters when the desktop preload API is present", async () => {
    const props = await loadDesktopGuiProps({ localRiverDesktop: fakeApi() });

    expect(props.vaultStore?.canPickVault()).toBe(true);
    expect(props.settingsStorage?.getItem("local-river:gui-settings")).toBe(JSON.stringify({ bridgeUrl: "http://127.0.0.1:8787" }));
    await expect(props.riverClient?.getStatus("http://127.0.0.1:8787")).resolves.toEqual({ ok: true, defaultProviderId: "openai", providers: [] });
    await expect(props.riverClient?.startManagedBridge?.({ bridgeUrl: "http://127.0.0.1:8787" })).resolves.toEqual({
      available: true,
      running: true,
      bridgeUrl: "http://127.0.0.1:8787"
    });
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
      getStatus: vi.fn(async () => ({ ok: true as const, defaultProviderId: "openai", providers: [] })),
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
        candidates: []
      })),
      getApprovedPatterns: vi.fn(async () => ({
        ok: true as const,
        patterns: []
      })),
      approvePattern: vi.fn(async (input) => ({
        ok: true as const,
        pattern: {
          id: "approved-pattern",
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
