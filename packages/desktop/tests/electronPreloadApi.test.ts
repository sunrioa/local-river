import { describe, expect, it, vi } from "vitest";
import { ELECTRON_IPC_CHANNELS } from "../src/electronIpcChannels";
import { createElectronPreloadApi } from "../src/electronPreloadApi";

describe("createElectronPreloadApi", () => {
  it("maps desktop API calls to Electron IPC channels", async () => {
    const invoke = vi.fn(async (channel: string) => {
      if (channel === ELECTRON_IPC_CHANNELS.settingsRead) {
        return { bridgeUrl: "http://127.0.0.1:8787" };
      }
      if (channel === ELECTRON_IPC_CHANNELS.vaultPick) {
        return { handle: "C:/Vault", index: { vaultPath: "C:/Vault", riverRoot: "River", threads: [], notes: [] } };
      }
      if (channel === ELECTRON_IPC_CHANNELS.bridgeStartManaged) {
        return { available: true, running: true, bridgeUrl: "http://127.0.0.1:8787" };
      }
      if (channel === ELECTRON_IPC_CHANNELS.riverGetStatus) {
        return { ok: true, defaultProviderId: "openai", providers: [] };
      }
      if (channel === ELECTRON_IPC_CHANNELS.riverSendAgentCorrection) {
        return { ok: true, correction: { id: "correction-1", sessionId: "session-codex" } };
      }
      if (channel === ELECTRON_IPC_CHANNELS.riverAppendTimelineEvent) {
        return { ok: true, threadId: "River/Threads/task.md", event: { type: "decision" } };
      }
      if (channel === ELECTRON_IPC_CHANNELS.riverGetPatternCandidates) {
        return { ok: true, blockedChannels: [], candidates: [] };
      }
      if (channel === ELECTRON_IPC_CHANNELS.riverGetApprovedPatterns) {
        return { ok: true, patterns: [] };
      }
      if (channel === ELECTRON_IPC_CHANNELS.riverApprovePattern) {
        return { ok: true, pattern: { id: "approved-pattern" } };
      }
      if (channel === ELECTRON_IPC_CHANNELS.riverGetProviderSettings) {
        return { ok: true, defaultProviderId: "openai", providers: [], writable: true };
      }
      if (channel === ELECTRON_IPC_CHANNELS.riverSaveProviders) {
        return { ok: true, defaultProviderId: "openai", providers: [], persisted: true };
      }
      if (channel === ELECTRON_IPC_CHANNELS.riverTestProvider) {
        return { ok: true, providerId: "openai", model: "gpt-4.1", latencyMs: 1, sample: "ok" };
      }
      return undefined;
    });
    const api = createElectronPreloadApi(invoke);

    await api.settings.read();
    await api.vault.pickVault("River");
    await api.bridge?.start({ bridgeUrl: "http://127.0.0.1:8787" });
    await api.river.getStatus("http://127.0.0.1:8787");
    await api.river.sendAgentCorrection({ bridgeUrl: "http://127.0.0.1:8787", sessionId: "session-codex", message: "Pause." });
    await api.river.appendTimelineEvent({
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
    await api.river.getPatternCandidates("http://127.0.0.1:8787");
    await api.river.getApprovedPatterns("http://127.0.0.1:8787");
    await api.river.approvePattern({
      bridgeUrl: "http://127.0.0.1:8787",
      title: "Pattern",
      sourceThread: "River/Threads/task.md",
      evidence: "Evidence"
    });
    await api.river.getProviderSettings("http://127.0.0.1:8787");
    await api.river.saveProviders({
      bridgeUrl: "http://127.0.0.1:8787",
      defaultProviderId: "openai",
      providers: [{ id: "openai", type: "openai-compatible", name: "OpenAI", apiKey: "sk-test", defaultModel: "gpt-4.1" }]
    });
    await api.river.testProvider({ bridgeUrl: "http://127.0.0.1:8787", providerId: "openai" });

    expect(invoke).toHaveBeenCalledWith(ELECTRON_IPC_CHANNELS.settingsRead);
    expect(invoke).toHaveBeenCalledWith(ELECTRON_IPC_CHANNELS.vaultPick, "River");
    expect(invoke).toHaveBeenCalledWith(ELECTRON_IPC_CHANNELS.bridgeStartManaged, { bridgeUrl: "http://127.0.0.1:8787" });
    expect(invoke).toHaveBeenCalledWith(ELECTRON_IPC_CHANNELS.riverGetStatus, "http://127.0.0.1:8787");
    expect(invoke).toHaveBeenCalledWith(ELECTRON_IPC_CHANNELS.riverSendAgentCorrection, {
      bridgeUrl: "http://127.0.0.1:8787",
      sessionId: "session-codex",
      message: "Pause."
    });
    expect(invoke).toHaveBeenCalledWith(ELECTRON_IPC_CHANNELS.riverAppendTimelineEvent, {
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
    expect(invoke).toHaveBeenCalledWith(ELECTRON_IPC_CHANNELS.riverGetPatternCandidates, "http://127.0.0.1:8787");
    expect(invoke).toHaveBeenCalledWith(ELECTRON_IPC_CHANNELS.riverGetApprovedPatterns, "http://127.0.0.1:8787");
    expect(invoke).toHaveBeenCalledWith(ELECTRON_IPC_CHANNELS.riverApprovePattern, {
      bridgeUrl: "http://127.0.0.1:8787",
      title: "Pattern",
      sourceThread: "River/Threads/task.md",
      evidence: "Evidence"
    });
    expect(invoke).toHaveBeenCalledWith(ELECTRON_IPC_CHANNELS.riverGetProviderSettings, "http://127.0.0.1:8787");
    expect(invoke).toHaveBeenCalledWith(ELECTRON_IPC_CHANNELS.riverSaveProviders, {
      bridgeUrl: "http://127.0.0.1:8787",
      defaultProviderId: "openai",
      providers: [{ id: "openai", type: "openai-compatible", name: "OpenAI", apiKey: "sk-test", defaultModel: "gpt-4.1" }]
    });
    expect(invoke).toHaveBeenCalledWith(ELECTRON_IPC_CHANNELS.riverTestProvider, { bridgeUrl: "http://127.0.0.1:8787", providerId: "openai" });
  });
});
