import { describe, expect, it, vi } from "vitest";
import { ELECTRON_IPC_CHANNELS } from "../src/electronIpcChannels";
import { createElectronDesktopIpcHandlers, registerElectronDesktopIpcHandlers } from "../src/electronIpcHandlers";
import type { DesktopMainBoundary } from "../src/mainBoundary";

describe("createElectronDesktopIpcHandlers", () => {
  it("uses the native dialog selection for Vault picking and persists the path", async () => {
    const boundary = fakeBoundary();
    const handlers = createElectronDesktopIpcHandlers(boundary, {
      dialog: {
        showOpenDialog: vi.fn(async () => ({ canceled: false, filePaths: ["C:/SelectedVault"] }))
      }
    });

    const result = await handlers[ELECTRON_IPC_CHANNELS.vaultPick]("River");

    expect(result).toEqual({ handle: "C:/SelectedVault", index: testVaultIndex("C:/SelectedVault") });
    expect(boundary.settings.write).toHaveBeenCalledWith({ bridgeUrl: "http://127.0.0.1:8787", vaultPath: "C:/SelectedVault" });
    expect(boundary.vault.reloadVault).toHaveBeenCalledWith("C:/SelectedVault", "River");
  });

  it("registers every desktop IPC handler", () => {
    const ipcMain = { handle: vi.fn() };

    registerElectronDesktopIpcHandlers(ipcMain, fakeBoundary());

    expect(ipcMain.handle).toHaveBeenCalledTimes(Object.keys(ELECTRON_IPC_CHANNELS).length);
    expect(ipcMain.handle).toHaveBeenCalledWith(ELECTRON_IPC_CHANNELS.riverAsk, expect.any(Function));
  });

  it("routes managed Bridge lifecycle through IPC handlers", async () => {
    const boundary = fakeBoundary();
    const handlers = createElectronDesktopIpcHandlers(boundary);

    const status = await handlers[ELECTRON_IPC_CHANNELS.bridgeStartManaged]({ bridgeUrl: "http://127.0.0.1:8787" });

    expect(status).toEqual({ available: true, running: true, bridgeUrl: "http://127.0.0.1:8787" });
    expect(boundary.bridge?.start).toHaveBeenCalledWith({ bridgeUrl: "http://127.0.0.1:8787" });
  });
});

function fakeBoundary(): DesktopMainBoundary<string> {
  return {
    settings: {
      read: vi.fn(async () => ({ bridgeUrl: "http://127.0.0.1:8787" })),
      write: vi.fn(async (settings) => settings)
    },
    vault: {
      canPickVault: vi.fn(async () => true),
      pickVault: vi.fn(async () => ({ handle: "C:/ConfiguredVault", index: testVaultIndex("C:/ConfiguredVault") })),
      reloadVault: vi.fn(async (handle) => testVaultIndex(handle)),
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

function testVaultIndex(vaultPath: string) {
  return {
    vaultPath,
    riverRoot: "River",
    threads: [],
    notes: []
  };
}
