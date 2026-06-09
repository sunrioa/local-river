import type { RiverGuiSettings } from "../../gui/src/guiSettings";
import type { CreateRiverGuiTaskThreadInput } from "../../gui/src/guiVaultStore";
import { ELECTRON_IPC_CHANNELS } from "./electronIpcChannels";
import type { DesktopMainBoundary } from "./mainBoundary";

export interface ElectronDialogLike {
  showOpenDialog(options: { properties: Array<"openDirectory" | "createDirectory"> }): Promise<{
    canceled: boolean;
    filePaths: string[];
  }>;
}

export interface ElectronIpcMainLike {
  handle(channel: string, listener: (event: unknown, ...args: unknown[]) => Promise<unknown>): void;
}

export interface ElectronDesktopIpcHandlerOptions {
  dialog?: ElectronDialogLike;
}

type ElectronDesktopIpcHandler = (...args: unknown[]) => Promise<unknown>;

export function createElectronDesktopIpcHandlers(
  boundary: DesktopMainBoundary<string>,
  options: ElectronDesktopIpcHandlerOptions = {}
): Record<string, ElectronDesktopIpcHandler> {
  return {
    [ELECTRON_IPC_CHANNELS.settingsRead]: () => boundary.settings.read(),
    [ELECTRON_IPC_CHANNELS.settingsWrite]: (settings) => boundary.settings.write(settings as RiverGuiSettings),
    [ELECTRON_IPC_CHANNELS.vaultCanPick]: () => boundary.vault.canPickVault(),
    [ELECTRON_IPC_CHANNELS.vaultPick]: async (riverRoot) => {
      const selectedVaultPath = await pickVaultPath(options.dialog);
      if (selectedVaultPath) {
        const settings = await boundary.settings.read();
        await boundary.settings.write({ ...settings, vaultPath: selectedVaultPath });
        return {
          handle: selectedVaultPath,
          index: await boundary.vault.reloadVault(selectedVaultPath, asOptionalString(riverRoot))
        };
      }

      return boundary.vault.pickVault(asOptionalString(riverRoot));
    },
    [ELECTRON_IPC_CHANNELS.vaultReload]: (handle, riverRoot) => boundary.vault.reloadVault(asRequiredString(handle, "Vault handle"), asOptionalString(riverRoot)),
    [ELECTRON_IPC_CHANNELS.vaultCreateTaskThread]: (input) =>
      boundary.vault.createTaskThread(input as CreateRiverGuiTaskThreadInput<string>),
    [ELECTRON_IPC_CHANNELS.bridgeGetManagedStatus]: () => requireManagedBridge(boundary).getStatus(),
    [ELECTRON_IPC_CHANNELS.bridgeStartManaged]: (input) =>
      requireManagedBridge(boundary).start(input as Parameters<NonNullable<DesktopMainBoundary["bridge"]>["start"]>[0]),
    [ELECTRON_IPC_CHANNELS.bridgeStopManaged]: () => requireManagedBridge(boundary).stop(),
    [ELECTRON_IPC_CHANNELS.riverGetStatus]: (bridgeUrl) => boundary.river.getStatus(asRequiredString(bridgeUrl, "Bridge URL")),
    [ELECTRON_IPC_CHANNELS.riverAsk]: (input) => boundary.river.ask(input as Parameters<DesktopMainBoundary["river"]["ask"]>[0]),
    [ELECTRON_IPC_CHANNELS.riverSendAgentCorrection]: (input) =>
      boundary.river.sendAgentCorrection(input as Parameters<DesktopMainBoundary["river"]["sendAgentCorrection"]>[0]),
    [ELECTRON_IPC_CHANNELS.riverLaunchAgentSession]: (input) =>
      boundary.river.launchAgentSession(input as Parameters<DesktopMainBoundary["river"]["launchAgentSession"]>[0]),
    [ELECTRON_IPC_CHANNELS.riverGetAgentRuntimeSnapshot]: (bridgeUrl, sessionId) =>
      boundary.river.getAgentRuntimeSnapshot(asRequiredString(bridgeUrl, "Bridge URL"), asRequiredString(sessionId, "Agent session id")),
    [ELECTRON_IPC_CHANNELS.riverAppendTimelineEvent]: (input) =>
      boundary.river.appendTimelineEvent(input as Parameters<DesktopMainBoundary["river"]["appendTimelineEvent"]>[0]),
    [ELECTRON_IPC_CHANNELS.riverGetPatternCandidates]: (bridgeUrl) =>
      boundary.river.getPatternCandidates(asRequiredString(bridgeUrl, "Bridge URL")),
    [ELECTRON_IPC_CHANNELS.riverGetApprovedPatterns]: (bridgeUrl) =>
      boundary.river.getApprovedPatterns(asRequiredString(bridgeUrl, "Bridge URL")),
    [ELECTRON_IPC_CHANNELS.riverApprovePattern]: (input) =>
      boundary.river.approvePattern(input as Parameters<DesktopMainBoundary["river"]["approvePattern"]>[0]),
    [ELECTRON_IPC_CHANNELS.riverGetProviderSettings]: (bridgeUrl) =>
      boundary.river.getProviderSettings(asRequiredString(bridgeUrl, "Bridge URL")),
    [ELECTRON_IPC_CHANNELS.riverSaveProviders]: (input) =>
      boundary.river.saveProviders(input as Parameters<DesktopMainBoundary["river"]["saveProviders"]>[0]),
    [ELECTRON_IPC_CHANNELS.riverTestProvider]: (input) =>
      boundary.river.testProvider(input as Parameters<DesktopMainBoundary["river"]["testProvider"]>[0])
  };
}

function requireManagedBridge(boundary: DesktopMainBoundary<string>): NonNullable<DesktopMainBoundary["bridge"]> {
  if (!boundary.bridge) {
    throw new Error("Managed Bridge is not available in this desktop boundary.");
  }
  return boundary.bridge;
}

export function registerElectronDesktopIpcHandlers(
  ipcMain: ElectronIpcMainLike,
  boundary: DesktopMainBoundary<string>,
  options: ElectronDesktopIpcHandlerOptions = {}
): void {
  const handlers = createElectronDesktopIpcHandlers(boundary, options);
  for (const [channel, handler] of Object.entries(handlers)) {
    ipcMain.handle(channel, (_event, ...args) => handler(...args));
  }
}

async function pickVaultPath(dialog: ElectronDialogLike | undefined): Promise<string | undefined> {
  if (!dialog) {
    return undefined;
  }

  const result = await dialog.showOpenDialog({ properties: ["openDirectory", "createDirectory"] });
  if (result.canceled) {
    return undefined;
  }

  return result.filePaths[0];
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

function asRequiredString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} is required.`);
  }

  return value;
}
