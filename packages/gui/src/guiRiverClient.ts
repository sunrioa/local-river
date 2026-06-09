import {
  appendTimelineEventViaBridge,
  askRiverViaBridge,
  approvePatternViaBridge,
  createBridgeEventSource,
  getApprovedPatternsViaBridge,
  getAgentRuntimeSnapshotViaBridge,
  getBridgeStatus,
  getProviderSettingsViaBridge,
  getPatternCandidatesViaBridge,
  launchAgentSessionViaBridge,
  saveProvidersViaBridge,
  sendAgentCorrectionViaBridge,
  testProviderViaBridge,
  type AskRiverViaBridgeInput,
  type AskRiverViaBridgeResponse,
  type BridgeApprovedPatternsResponse,
  type BridgeApprovePatternInput,
  type BridgeApprovePatternResponse,
  type BridgeAgentCorrectionInput,
  type BridgeAgentCorrectionResponse,
  type BridgeEventHandler,
  type BridgeFetchLike,
  type BridgeLaunchAgentSessionInput,
  type BridgeLaunchAgentSessionResponse,
  type BridgeAgentRuntimeSnapshotResponse,
  type BridgeProviderSettingsResponse,
  type BridgeSaveProvidersInput,
  type BridgeSaveProvidersResponse,
  type BridgeTestProviderInput,
  type BridgeTestProviderResponse,
  type BridgeAppendTimelineInput,
  type BridgeAppendTimelineResponse,
  type BridgePatternCandidatesResponse,
  type BridgeStatus
} from "./bridgeClient";

export interface RiverGuiRiverClient {
  getStatus(bridgeUrl: string, bridgeToken?: string): Promise<BridgeStatus>;
  ask(input: AskRiverViaBridgeInput): Promise<AskRiverViaBridgeResponse>;
  sendAgentCorrection(input: BridgeAgentCorrectionInput): Promise<BridgeAgentCorrectionResponse>;
  launchAgentSession(input: BridgeLaunchAgentSessionInput): Promise<BridgeLaunchAgentSessionResponse>;
  getAgentRuntimeSnapshot(bridgeUrl: string, sessionId: string, bridgeToken?: string): Promise<BridgeAgentRuntimeSnapshotResponse>;
  getPatternCandidates(bridgeUrl: string, bridgeToken?: string): Promise<BridgePatternCandidatesResponse>;
  getApprovedPatterns(bridgeUrl: string, bridgeToken?: string): Promise<BridgeApprovedPatternsResponse>;
  approvePattern(input: BridgeApprovePatternInput): Promise<BridgeApprovePatternResponse>;
  appendTimelineEvent(input: BridgeAppendTimelineInput): Promise<BridgeAppendTimelineResponse>;
  getProviderSettings(bridgeUrl: string, bridgeToken?: string): Promise<BridgeProviderSettingsResponse>;
  saveProviders(input: BridgeSaveProvidersInput): Promise<BridgeSaveProvidersResponse>;
  testProvider(input: BridgeTestProviderInput): Promise<BridgeTestProviderResponse>;
  createEventSource(bridgeUrl: string, bridgeToken: string | undefined, onMessage: BridgeEventHandler): { close(): void } | undefined;
  getManagedBridgeStatus?(): Promise<RiverGuiManagedBridgeStatus>;
  startManagedBridge?(input: RiverGuiStartManagedBridgeInput): Promise<RiverGuiManagedBridgeStatus>;
  stopManagedBridge?(): Promise<RiverGuiManagedBridgeStatus>;
}

export interface RiverGuiManagedBridgeStatus {
  available: boolean;
  running: boolean;
  bridgeUrl: string;
  host?: string;
  port?: number;
  configPath?: string;
  vaultPath?: string;
  error?: string;
}

export interface RiverGuiStartManagedBridgeInput {
  bridgeUrl?: string;
  bridgeToken?: string;
  vaultPath?: string;
}

export function createBridgeHttpRiverClient(fetchImpl?: BridgeFetchLike): RiverGuiRiverClient {
  return {
    getStatus: (bridgeUrl, bridgeToken) => getBridgeStatus(bridgeUrl, fetchImpl, bridgeToken),
    ask: (input) => askRiverViaBridge(input, fetchImpl),
    sendAgentCorrection: (input) => sendAgentCorrectionViaBridge(input, fetchImpl),
    launchAgentSession: (input) => launchAgentSessionViaBridge(input, fetchImpl),
    getAgentRuntimeSnapshot: (bridgeUrl, sessionId, bridgeToken) => getAgentRuntimeSnapshotViaBridge(bridgeUrl, sessionId, fetchImpl, bridgeToken),
    getPatternCandidates: (bridgeUrl, bridgeToken) => getPatternCandidatesViaBridge(bridgeUrl, fetchImpl, bridgeToken),
    getApprovedPatterns: (bridgeUrl, bridgeToken) => getApprovedPatternsViaBridge(bridgeUrl, fetchImpl, bridgeToken),
    approvePattern: (input) => approvePatternViaBridge(input, fetchImpl),
    appendTimelineEvent: (input) => appendTimelineEventViaBridge(input, fetchImpl),
    getProviderSettings: (bridgeUrl, bridgeToken) => getProviderSettingsViaBridge(bridgeUrl, fetchImpl, bridgeToken),
    saveProviders: (input) => saveProvidersViaBridge(input, fetchImpl),
    testProvider: (input) => testProviderViaBridge(input, fetchImpl),
    createEventSource: createBridgeEventSource
  };
}

export const bridgeHttpRiverClient = createBridgeHttpRiverClient();
