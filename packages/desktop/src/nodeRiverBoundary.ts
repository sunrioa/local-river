import {
  appendTimelineEventViaBridge,
  approvePatternViaBridge,
  askRiverViaBridge,
  getApprovedPatternsViaBridge,
  getAgentRuntimeSnapshotViaBridge,
  getBridgeStatus,
  getPatternCandidatesViaBridge,
  getProviderSettingsViaBridge,
  launchAgentSessionViaBridge,
  saveProvidersViaBridge,
  sendAgentCorrectionViaBridge,
  testProviderViaBridge,
  type AskRiverViaBridgeInput,
  type AskRiverViaBridgeResponse,
  type BridgeAgentCorrectionInput,
  type BridgeAgentCorrectionResponse,
  type BridgeAppendTimelineInput,
  type BridgeAppendTimelineResponse,
  type BridgeApprovedPatternsResponse,
  type BridgeApprovePatternInput,
  type BridgeApprovePatternResponse,
  type BridgeFetchLike,
  type BridgeLaunchAgentSessionInput,
  type BridgeLaunchAgentSessionResponse,
  type BridgeAgentRuntimeSnapshotResponse,
  type BridgePatternCandidatesResponse,
  type BridgeProviderSettingsResponse,
  type BridgeSaveProvidersInput,
  type BridgeSaveProvidersResponse,
  type BridgeStatus,
  type BridgeTestProviderInput,
  type BridgeTestProviderResponse
} from "../../gui/src/bridgeClient";
import type { DesktopRiverBoundary } from "./mainBoundary";

export class NodeRiverBoundary implements DesktopRiverBoundary {
  constructor(private readonly fetchImpl?: BridgeFetchLike) {}

  async getStatus(bridgeUrl: string): Promise<BridgeStatus> {
    return getBridgeStatus(bridgeUrl, this.fetchImpl);
  }

  async ask(input: AskRiverViaBridgeInput): Promise<AskRiverViaBridgeResponse> {
    return askRiverViaBridge(input, this.fetchImpl);
  }

  async sendAgentCorrection(input: BridgeAgentCorrectionInput): Promise<BridgeAgentCorrectionResponse> {
    return sendAgentCorrectionViaBridge(input, this.fetchImpl);
  }

  async launchAgentSession(input: BridgeLaunchAgentSessionInput): Promise<BridgeLaunchAgentSessionResponse> {
    return launchAgentSessionViaBridge(input, this.fetchImpl);
  }

  async getAgentRuntimeSnapshot(bridgeUrl: string, sessionId: string): Promise<BridgeAgentRuntimeSnapshotResponse> {
    return getAgentRuntimeSnapshotViaBridge(bridgeUrl, sessionId, this.fetchImpl);
  }

  async appendTimelineEvent(input: BridgeAppendTimelineInput): Promise<BridgeAppendTimelineResponse> {
    return appendTimelineEventViaBridge(input, this.fetchImpl);
  }

  async getPatternCandidates(bridgeUrl: string): Promise<BridgePatternCandidatesResponse> {
    return getPatternCandidatesViaBridge(bridgeUrl, this.fetchImpl);
  }

  async getApprovedPatterns(bridgeUrl: string): Promise<BridgeApprovedPatternsResponse> {
    return getApprovedPatternsViaBridge(bridgeUrl, this.fetchImpl);
  }

  async approvePattern(input: BridgeApprovePatternInput): Promise<BridgeApprovePatternResponse> {
    return approvePatternViaBridge(input, this.fetchImpl);
  }

  async getProviderSettings(bridgeUrl: string): Promise<BridgeProviderSettingsResponse> {
    return getProviderSettingsViaBridge(bridgeUrl, this.fetchImpl);
  }

  async saveProviders(input: BridgeSaveProvidersInput): Promise<BridgeSaveProvidersResponse> {
    return saveProvidersViaBridge(input, this.fetchImpl);
  }

  async testProvider(input: BridgeTestProviderInput): Promise<BridgeTestProviderResponse> {
    return testProviderViaBridge(input, this.fetchImpl);
  }
}
