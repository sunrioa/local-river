import type {
  AskRiverViaBridgeInput,
  AskRiverViaBridgeResponse,
  BridgeAgentCorrectionInput,
  BridgeAgentCorrectionResponse,
  BridgeAppendTimelineInput,
  BridgeAppendTimelineResponse,
  BridgeApprovedPatternsResponse,
  BridgeApprovePatternInput,
  BridgeApprovePatternResponse,
  BridgeLaunchAgentSessionInput,
  BridgeLaunchAgentSessionResponse,
  BridgeAgentRuntimeSnapshotResponse,
  BridgePatternCandidatesResponse,
  BridgeProviderSettingsResponse,
  BridgeSaveProvidersInput,
  BridgeSaveProvidersResponse,
  BridgeStatus,
  BridgeTestProviderInput,
  BridgeTestProviderResponse
} from "../../gui/src/bridgeClient";
import type { RiverGuiManagedBridgeStatus, RiverGuiStartManagedBridgeInput } from "../../gui/src/guiRiverClient";
import type { RiverGuiSettings } from "../../gui/src/guiSettings";
import type { CreateRiverGuiTaskThreadInput, RiverGuiVaultSession } from "../../gui/src/guiVaultStore";
import type { RiverGuiVaultIndex } from "../../gui/src/guiVaultAdapter";

export interface DesktopMainBoundary<TVaultHandle = string> {
  settings: DesktopSettingsBoundary;
  vault: DesktopVaultBoundary<TVaultHandle>;
  river: DesktopRiverBoundary;
  bridge?: DesktopManagedBridgeBoundary;
}

export interface DesktopSettingsBoundary {
  read(): Promise<RiverGuiSettings>;
  write(settings: RiverGuiSettings): Promise<RiverGuiSettings>;
}

export interface DesktopVaultBoundary<TVaultHandle = string> {
  canPickVault(): Promise<boolean>;
  pickVault(riverRoot?: string): Promise<RiverGuiVaultSession<TVaultHandle>>;
  reloadVault(handle: TVaultHandle, riverRoot?: string): Promise<RiverGuiVaultIndex>;
  createTaskThread(input: CreateRiverGuiTaskThreadInput<TVaultHandle>): Promise<string>;
}

export interface DesktopRiverBoundary {
  getStatus(bridgeUrl: string): Promise<BridgeStatus>;
  ask(input: AskRiverViaBridgeInput): Promise<AskRiverViaBridgeResponse>;
  sendAgentCorrection(input: BridgeAgentCorrectionInput): Promise<BridgeAgentCorrectionResponse>;
  launchAgentSession(input: BridgeLaunchAgentSessionInput): Promise<BridgeLaunchAgentSessionResponse>;
  getAgentRuntimeSnapshot(bridgeUrl: string, sessionId: string): Promise<BridgeAgentRuntimeSnapshotResponse>;
  appendTimelineEvent(input: BridgeAppendTimelineInput): Promise<BridgeAppendTimelineResponse>;
  getPatternCandidates(bridgeUrl: string): Promise<BridgePatternCandidatesResponse>;
  getApprovedPatterns(bridgeUrl: string): Promise<BridgeApprovedPatternsResponse>;
  approvePattern(input: BridgeApprovePatternInput): Promise<BridgeApprovePatternResponse>;
  getProviderSettings(bridgeUrl: string): Promise<BridgeProviderSettingsResponse>;
  saveProviders(input: BridgeSaveProvidersInput): Promise<BridgeSaveProvidersResponse>;
  testProvider(input: BridgeTestProviderInput): Promise<BridgeTestProviderResponse>;
}

export interface DesktopManagedBridgeBoundary {
  getStatus(): Promise<RiverGuiManagedBridgeStatus>;
  start(input: RiverGuiStartManagedBridgeInput): Promise<RiverGuiManagedBridgeStatus>;
  stop(): Promise<RiverGuiManagedBridgeStatus>;
}
