import type { RiverGuiRiverClient } from "../../gui/src/guiRiverClient";
import type { RiverGuiSettings, RiverGuiSettingsStorage } from "../../gui/src/guiSettings";
import type { RiverGuiVaultStore } from "../../gui/src/guiVaultStore";
import { createBridgeEventSource } from "../../gui/src/bridgeClient";
import type { LocalRiverDesktopApi } from "./preloadContract";

export interface DesktopRendererAdapters {
  settingsStorage: RiverGuiSettingsStorage;
  vaultStore: RiverGuiVaultStore;
  riverClient: RiverGuiRiverClient;
}

export interface DesktopRendererAdapterOptions {
  initialSettings?: RiverGuiSettings;
}

export async function loadDesktopRendererAdapters(api: LocalRiverDesktopApi): Promise<DesktopRendererAdapters> {
  return createDesktopRendererAdapters(api, {
    initialSettings: await api.settings.read()
  });
}

export function createDesktopRendererAdapters(api: LocalRiverDesktopApi, options: DesktopRendererAdapterOptions = {}): DesktopRendererAdapters {
  return {
    settingsStorage: createDesktopSettingsStorage(api, options.initialSettings),
    vaultStore: {
      canPickVault: () => true,
      pickVault: (riverRoot) => api.vault.pickVault(riverRoot),
      reloadVault: (handle, riverRoot) => api.vault.reloadVault(handle as string, riverRoot),
      createTaskThread: (input) =>
        api.vault.createTaskThread({
          ...input,
          handle: input.handle as string
        })
    },
    riverClient: {
      getStatus: (bridgeUrl) => api.river.getStatus(bridgeUrl),
      ask: (input) => api.river.ask(input),
      sendAgentCorrection: (input) => api.river.sendAgentCorrection(input),
      launchAgentSession: (input) => api.river.launchAgentSession(input),
      getAgentRuntimeSnapshot: (bridgeUrl, sessionId) => api.river.getAgentRuntimeSnapshot(bridgeUrl, sessionId),
      getPatternCandidates: (bridgeUrl) => api.river.getPatternCandidates(bridgeUrl),
      getApprovedPatterns: (bridgeUrl) => api.river.getApprovedPatterns(bridgeUrl),
      approvePattern: (input) => api.river.approvePattern(input),
      appendTimelineEvent: (input) => api.river.appendTimelineEvent(input),
      getProviderSettings: (bridgeUrl) => api.river.getProviderSettings(bridgeUrl),
      saveProviders: (input) => api.river.saveProviders(input),
      testProvider: (input) => api.river.testProvider(input),
      createEventSource: createBridgeEventSource,
      ...(api.bridge
        ? {
            getManagedBridgeStatus: () => api.bridge!.getStatus(),
            startManagedBridge: (input) => api.bridge!.start(input),
            stopManagedBridge: () => api.bridge!.stop()
          }
        : {})
    }
  };
}

function createDesktopSettingsStorage(api: LocalRiverDesktopApi, initialSettings: RiverGuiSettings | undefined): RiverGuiSettingsStorage {
  let cached: RiverGuiSettings | undefined = initialSettings;

  return {
    getItem: (key) => {
      if (key !== "local-river:gui-settings") {
        return null;
      }
      return cached ? JSON.stringify(cached) : null;
    },
    setItem: (key, value) => {
      if (key !== "local-river:gui-settings") {
        return;
      }

      cached = JSON.parse(value) as RiverGuiSettings;
      void api.settings.write(cached);
    }
  };
}

export function getDesktopApiFromWindow(win: Pick<Window, "localRiverDesktop"> = window): LocalRiverDesktopApi | undefined {
  return win.localRiverDesktop;
}
