import type {
  AskRiverViaBridgeInput,
  BridgeAgentCorrectionInput,
  BridgeAppendTimelineInput,
  BridgeLaunchAgentSessionInput,
  BridgeApprovePatternInput,
  BridgeSaveProvidersInput,
  BridgeTestProviderInput
} from "../../gui/src/bridgeClient";
import type { RiverGuiStartManagedBridgeInput } from "../../gui/src/guiRiverClient";
import type { RiverGuiSettings } from "../../gui/src/guiSettings";
import type { CreateRiverGuiTaskThreadInput } from "../../gui/src/guiVaultStore";
import { ELECTRON_IPC_CHANNELS } from "./electronIpcChannels";
import type { LocalRiverDesktopApi } from "./preloadContract";

export type ElectronInvoke = (channel: string, ...args: unknown[]) => Promise<unknown>;

export function createElectronPreloadApi(invoke: ElectronInvoke): LocalRiverDesktopApi {
  return {
    settings: {
      read: () => invoke(ELECTRON_IPC_CHANNELS.settingsRead) as Promise<RiverGuiSettings>,
      write: (settings) => invoke(ELECTRON_IPC_CHANNELS.settingsWrite, settings) as Promise<RiverGuiSettings>
    },
    vault: {
      canPickVault: () => invoke(ELECTRON_IPC_CHANNELS.vaultCanPick) as Promise<boolean>,
      pickVault: (riverRoot) => invoke(ELECTRON_IPC_CHANNELS.vaultPick, riverRoot) as ReturnType<LocalRiverDesktopApi["vault"]["pickVault"]>,
      reloadVault: (handle, riverRoot) =>
        invoke(ELECTRON_IPC_CHANNELS.vaultReload, handle, riverRoot) as ReturnType<LocalRiverDesktopApi["vault"]["reloadVault"]>,
      createTaskThread: (input) =>
        invoke(ELECTRON_IPC_CHANNELS.vaultCreateTaskThread, input as CreateRiverGuiTaskThreadInput<string>) as ReturnType<
          LocalRiverDesktopApi["vault"]["createTaskThread"]
        >
    },
    bridge: {
      getStatus: () => invoke(ELECTRON_IPC_CHANNELS.bridgeGetManagedStatus) as ReturnType<NonNullable<LocalRiverDesktopApi["bridge"]>["getStatus"]>,
      start: (input) =>
        invoke(ELECTRON_IPC_CHANNELS.bridgeStartManaged, input as RiverGuiStartManagedBridgeInput) as ReturnType<
          NonNullable<LocalRiverDesktopApi["bridge"]>["start"]
        >,
      stop: () => invoke(ELECTRON_IPC_CHANNELS.bridgeStopManaged) as ReturnType<NonNullable<LocalRiverDesktopApi["bridge"]>["stop"]>
    },
    river: {
      getStatus: (bridgeUrl) => invoke(ELECTRON_IPC_CHANNELS.riverGetStatus, bridgeUrl) as ReturnType<LocalRiverDesktopApi["river"]["getStatus"]>,
      ask: (input) => invoke(ELECTRON_IPC_CHANNELS.riverAsk, input as AskRiverViaBridgeInput) as ReturnType<LocalRiverDesktopApi["river"]["ask"]>,
      sendAgentCorrection: (input) =>
        invoke(ELECTRON_IPC_CHANNELS.riverSendAgentCorrection, input as BridgeAgentCorrectionInput) as ReturnType<
          LocalRiverDesktopApi["river"]["sendAgentCorrection"]
        >,
      launchAgentSession: (input) =>
        invoke(ELECTRON_IPC_CHANNELS.riverLaunchAgentSession, input as BridgeLaunchAgentSessionInput) as ReturnType<
          LocalRiverDesktopApi["river"]["launchAgentSession"]
        >,
      getAgentRuntimeSnapshot: (bridgeUrl, sessionId) =>
        invoke(ELECTRON_IPC_CHANNELS.riverGetAgentRuntimeSnapshot, bridgeUrl, sessionId) as ReturnType<
          LocalRiverDesktopApi["river"]["getAgentRuntimeSnapshot"]
        >,
      appendTimelineEvent: (input) =>
        invoke(ELECTRON_IPC_CHANNELS.riverAppendTimelineEvent, input as BridgeAppendTimelineInput) as ReturnType<
          LocalRiverDesktopApi["river"]["appendTimelineEvent"]
        >,
      getProviderSettings: (bridgeUrl) =>
        invoke(ELECTRON_IPC_CHANNELS.riverGetProviderSettings, bridgeUrl) as ReturnType<LocalRiverDesktopApi["river"]["getProviderSettings"]>,
      getPatternCandidates: (bridgeUrl) =>
        invoke(ELECTRON_IPC_CHANNELS.riverGetPatternCandidates, bridgeUrl) as ReturnType<LocalRiverDesktopApi["river"]["getPatternCandidates"]>,
      getApprovedPatterns: (bridgeUrl) =>
        invoke(ELECTRON_IPC_CHANNELS.riverGetApprovedPatterns, bridgeUrl) as ReturnType<LocalRiverDesktopApi["river"]["getApprovedPatterns"]>,
      approvePattern: (input) =>
        invoke(ELECTRON_IPC_CHANNELS.riverApprovePattern, input as BridgeApprovePatternInput) as ReturnType<
          LocalRiverDesktopApi["river"]["approvePattern"]
        >,
      saveProviders: (input) =>
        invoke(ELECTRON_IPC_CHANNELS.riverSaveProviders, input as BridgeSaveProvidersInput) as ReturnType<
          LocalRiverDesktopApi["river"]["saveProviders"]
        >,
      testProvider: (input) =>
        invoke(ELECTRON_IPC_CHANNELS.riverTestProvider, input as BridgeTestProviderInput) as ReturnType<LocalRiverDesktopApi["river"]["testProvider"]>
    }
  };
}
