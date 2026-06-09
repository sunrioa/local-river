import type { ProviderMessage } from "../../../src/providers/types";
import type { ContextSource, ProviderType } from "../../../src/types";
import type { RiverThreadTimelineEvent } from "../../../src/core/schema/timeline";

export interface AskRiverViaBridgeInput {
  bridgeUrl: string;
  bridgeToken?: string;
  providerId?: string;
  model?: string;
  messages?: ProviderMessage[];
  threadMarkdown?: string;
  prompt?: string;
  sources?: ContextSource[];
}

export interface AskRiverViaBridgeResponse {
  text: string;
  providerId: string;
  model: string;
  sources: ContextSource[];
}

export interface BridgeStatusProvider {
  id: string;
  type: ProviderType;
  name: string;
  defaultModel: string;
  baseUrl?: string;
}

export interface BridgeProviderSettingsSummary extends BridgeStatusProvider {
  hasApiKey: boolean;
  apiKeyPreview?: string;
}

export interface BridgeStatus {
  ok: true;
  defaultProviderId: string;
  providers: BridgeStatusProvider[];
  channels?: BridgeStatusChannel[];
  agentSessions?: BridgeAgentSessionSummary[];
}

export interface BridgeStatusChannel {
  id: string;
  name: string;
  visibility: "public-internal" | "channel-private" | "sensitive" | "restricted";
  description?: string;
  topic?: string;
  policy: {
    allowAgentLaunch: boolean;
    allowPatternMining: boolean;
    sensitive: boolean;
  };
}

export interface BridgeAgentSessionSummary {
  id: string;
  status: string;
  user: string;
  device: string;
  repo: string;
  branch: string;
  worktree: string;
  agent: {
    type: string;
    label: string;
    version?: string;
  };
  startedAt: string;
  updatedAt: string;
  threadId: string;
  pid?: number;
  transport?: "pty" | "stdio";
  injectionSupported?: boolean;
  changedFiles?: string[];
  testResult?: "unknown" | "passed" | "failed";
}

export interface BridgeAgentCorrectionInput {
  bridgeUrl: string;
  bridgeToken?: string;
  sessionId: string;
  message: string;
  reviewer?: string;
  mode?: "comment" | "inject-next-turn" | "pause-for-review" | "stop";
}

export interface BridgeLaunchAgentSessionInput {
  bridgeUrl: string;
  bridgeToken?: string;
  id?: string;
  agentType: "codex" | "claude-code" | "generic-cli";
  command?: string;
  args?: string[];
  repo: string;
  branch?: string;
  worktree: string;
  threadId: string;
  user?: string;
  device?: string;
  initialPrompt?: string;
  transport?: "auto" | "pty" | "stdio";
}

export interface BridgeLaunchAgentSessionResponse {
  ok: true;
  managed: {
    session: BridgeAgentSessionSummary;
    pid?: number;
    command: string;
    args: string[];
    transport: "pty" | "stdio";
    injectionSupported: boolean;
    startedAt: string;
  };
}

export interface BridgeAgentOutputEvent {
  stream: "stdout" | "stderr" | "terminal" | "river";
  text: string;
  timestamp: string;
}

export interface BridgeAgentRuntimeSnapshot {
  session: BridgeAgentSessionSummary;
  output: BridgeAgentOutputEvent[];
  managed: boolean;
  changedFiles: string[];
  gitDiff: string;
  testResult: "unknown" | "passed" | "failed";
  testSummary: string;
  collectedAt: string;
}

export interface BridgeAgentRuntimeSnapshotResponse {
  ok: true;
  snapshot: BridgeAgentRuntimeSnapshot;
}

export interface BridgeAgentCorrectionResponse {
  ok: true;
  delivered?: boolean;
  correction: {
    id: string;
    sessionId: string;
    mode: string;
    reviewer: string;
    message: string;
    createdAt: string;
    status: string;
  };
}

export interface BridgeApprovedPattern {
  id: string;
  title: string;
  sourceThread: string;
  evidence: string;
  approvedBy: string;
  approvedAt: string;
  path?: string;
}

export interface BridgePatternCandidate {
  title: string;
  sourceThread: string;
  evidence: string;
  status: "candidate";
}

export interface BridgePatternCandidatesResponse {
  ok: true;
  blockedChannels: string[];
  candidates: BridgePatternCandidate[];
}

export interface BridgeApprovedPatternsResponse {
  ok: true;
  patterns: BridgeApprovedPattern[];
}

export interface BridgeApprovePatternInput {
  bridgeUrl: string;
  bridgeToken?: string;
  title: string;
  sourceThread: string;
  evidence: string;
  approvedBy?: string;
}

export interface BridgeApprovePatternResponse {
  ok: true;
  pattern: BridgeApprovedPattern;
}

export interface BridgeAppendTimelineInput {
  bridgeUrl: string;
  bridgeToken?: string;
  threadId: string;
  event: RiverThreadTimelineEvent;
}

export interface BridgeAppendTimelineResponse {
  ok: true;
  threadId: string;
  event: RiverThreadTimelineEvent;
}

export interface BridgeProviderSettingsResponse {
  ok: true;
  defaultProviderId: string;
  providers: BridgeProviderSettingsSummary[];
  writable: boolean;
}

export interface BridgeSaveProvidersInput {
  bridgeUrl: string;
  bridgeToken?: string;
  defaultProviderId: string;
  providers: Array<{
    id: string;
    type: ProviderType;
    name: string;
    baseUrl?: string;
    apiKey: string;
    defaultModel: string;
  }>;
}

export interface BridgeSaveProvidersResponse {
  ok: true;
  defaultProviderId: string;
  providers: BridgeProviderSettingsSummary[];
  persisted: boolean;
}

export interface BridgeTestProviderInput {
  bridgeUrl: string;
  bridgeToken?: string;
  providerId?: string;
  model?: string;
  profile?: {
    id: string;
    type: ProviderType;
    name: string;
    baseUrl?: string;
    apiKey: string;
    defaultModel: string;
  };
}

export interface BridgeTestProviderResponse {
  ok: true;
  providerId: string;
  model: string;
  latencyMs: number;
  sample: string;
}

export type BridgeFetchLike = (
  url: string,
  init: {
    method: "GET" | "POST";
    headers: Record<string, string>;
    body?: string;
  }
) => Promise<{
  ok: boolean;
  status: number;
  text(): Promise<string>;
}>;

export async function askRiverViaBridge(
  input: AskRiverViaBridgeInput,
  fetchImpl: BridgeFetchLike = getGlobalFetch()
): Promise<AskRiverViaBridgeResponse> {
  const response = await fetchImpl(`${input.bridgeUrl.replace(/\/$/, "")}/v1/river/ask`, {
    method: "POST",
    headers: bridgeHeaders(input.bridgeToken),
    body: JSON.stringify({
      providerId: input.providerId,
      model: input.model,
      messages: input.messages,
      threadMarkdown: input.threadMarkdown,
      prompt: input.prompt,
      sources: input.sources
    })
  });
  const text = await response.text();
  const json = parseJson(text);

  if (!response.ok) {
    throw new Error(extractError(json) || `Local River bridge request failed with status ${response.status}`);
  }

  return json as AskRiverViaBridgeResponse;
}

export async function getBridgeStatus(bridgeUrl: string, fetchImpl: BridgeFetchLike = getGlobalFetch(), bridgeToken?: string): Promise<BridgeStatus> {
  const response = await fetchImpl(`${bridgeUrl.replace(/\/$/, "")}/v1/bridge/status`, {
    method: "GET",
    headers: bridgeHeaders(bridgeToken)
  });
  const text = await response.text();
  const json = parseJson(text);

  if (!response.ok) {
    throw new Error(extractError(json) || `Local River bridge status failed with status ${response.status}`);
  }

  return json as BridgeStatus;
}

export async function sendAgentCorrectionViaBridge(
  input: BridgeAgentCorrectionInput,
  fetchImpl: BridgeFetchLike = getGlobalFetch()
): Promise<BridgeAgentCorrectionResponse> {
  const response = await fetchImpl(`${input.bridgeUrl.replace(/\/$/, "")}/v1/agent-sessions/${encodeURIComponent(input.sessionId)}/corrections`, {
    method: "POST",
    headers: bridgeHeaders(input.bridgeToken),
    body: JSON.stringify({
      message: input.message,
      reviewer: input.reviewer,
      mode: input.mode
    })
  });
  const text = await response.text();
  const json = parseJson(text);

  if (!response.ok) {
    throw new Error(extractError(json) || `Local River agent correction failed with status ${response.status}`);
  }

  return json as BridgeAgentCorrectionResponse;
}

export async function launchAgentSessionViaBridge(
  input: BridgeLaunchAgentSessionInput,
  fetchImpl: BridgeFetchLike = getGlobalFetch()
): Promise<BridgeLaunchAgentSessionResponse> {
  const response = await fetchImpl(`${input.bridgeUrl.replace(/\/$/, "")}/v1/agent-sessions/launch`, {
    method: "POST",
    headers: bridgeHeaders(input.bridgeToken),
    body: JSON.stringify({
      id: input.id,
      agentType: input.agentType,
      command: input.command,
      args: input.args,
      repo: input.repo,
      branch: input.branch,
      worktree: input.worktree,
      threadId: input.threadId,
      user: input.user,
      device: input.device,
      initialPrompt: input.initialPrompt,
      transport: input.transport
    })
  });
  const text = await response.text();
  const json = parseJson(text);

  if (!response.ok) {
    throw new Error(extractError(json) || `Local River agent launch failed with status ${response.status}`);
  }

  return json as BridgeLaunchAgentSessionResponse;
}

export async function getAgentRuntimeSnapshotViaBridge(
  bridgeUrl: string,
  sessionId: string,
  fetchImpl: BridgeFetchLike = getGlobalFetch(),
  bridgeToken?: string
): Promise<BridgeAgentRuntimeSnapshotResponse> {
  const response = await fetchImpl(`${bridgeUrl.replace(/\/$/, "")}/v1/agent-sessions/${encodeURIComponent(sessionId)}/snapshot`, {
    method: "GET",
    headers: bridgeHeaders(bridgeToken)
  });
  const text = await response.text();
  const json = parseJson(text);

  if (!response.ok) {
    throw new Error(extractError(json) || `Local River agent snapshot failed with status ${response.status}`);
  }

  return json as BridgeAgentRuntimeSnapshotResponse;
}

export async function getPatternCandidatesViaBridge(
  bridgeUrl: string,
  fetchImpl: BridgeFetchLike = getGlobalFetch(),
  bridgeToken?: string
): Promise<BridgePatternCandidatesResponse> {
  const response = await fetchImpl(`${bridgeUrl.replace(/\/$/, "")}/v1/patterns/candidates`, {
    method: "GET",
    headers: bridgeHeaders(bridgeToken)
  });
  const text = await response.text();
  const json = parseJson(text);
  if (!response.ok) {
    throw new Error(extractError(json) || `Local River pattern candidates failed with status ${response.status}`);
  }
  return json as BridgePatternCandidatesResponse;
}

export async function getApprovedPatternsViaBridge(
  bridgeUrl: string,
  fetchImpl: BridgeFetchLike = getGlobalFetch(),
  bridgeToken?: string
): Promise<BridgeApprovedPatternsResponse> {
  const response = await fetchImpl(`${bridgeUrl.replace(/\/$/, "")}/v1/patterns/approved`, {
    method: "GET",
    headers: bridgeHeaders(bridgeToken)
  });
  const text = await response.text();
  const json = parseJson(text);
  if (!response.ok) {
    throw new Error(extractError(json) || `Local River approved patterns failed with status ${response.status}`);
  }
  return json as BridgeApprovedPatternsResponse;
}

export async function approvePatternViaBridge(
  input: BridgeApprovePatternInput,
  fetchImpl: BridgeFetchLike = getGlobalFetch()
): Promise<BridgeApprovePatternResponse> {
  const response = await fetchImpl(`${input.bridgeUrl.replace(/\/$/, "")}/v1/patterns/approved`, {
    method: "POST",
    headers: bridgeHeaders(input.bridgeToken),
    body: JSON.stringify({
      title: input.title,
      sourceThread: input.sourceThread,
      evidence: input.evidence,
      approvedBy: input.approvedBy
    })
  });
  const text = await response.text();
  const json = parseJson(text);
  if (!response.ok) {
    throw new Error(extractError(json) || `Local River approve pattern failed with status ${response.status}`);
  }
  return json as BridgeApprovePatternResponse;
}

export async function appendTimelineEventViaBridge(
  input: BridgeAppendTimelineInput,
  fetchImpl: BridgeFetchLike = getGlobalFetch()
): Promise<BridgeAppendTimelineResponse> {
  const response = await fetchImpl(`${input.bridgeUrl.replace(/\/$/, "")}/v1/threads/timeline`, {
    method: "POST",
    headers: bridgeHeaders(input.bridgeToken),
    body: JSON.stringify({
      threadId: input.threadId,
      event: input.event
    })
  });
  const text = await response.text();
  const json = parseJson(text);
  if (!response.ok) {
    throw new Error(extractError(json) || `Local River append timeline failed with status ${response.status}`);
  }
  return json as BridgeAppendTimelineResponse;
}

export async function getProviderSettingsViaBridge(
  bridgeUrl: string,
  fetchImpl: BridgeFetchLike = getGlobalFetch(),
  bridgeToken?: string
): Promise<BridgeProviderSettingsResponse> {
  const response = await fetchImpl(`${bridgeUrl.replace(/\/$/, "")}/v1/providers`, {
    method: "GET",
    headers: bridgeHeaders(bridgeToken)
  });
  const text = await response.text();
  const json = parseJson(text);
  if (!response.ok) {
    throw new Error(extractError(json) || `Local River provider settings failed with status ${response.status}`);
  }
  return json as BridgeProviderSettingsResponse;
}

export async function saveProvidersViaBridge(
  input: BridgeSaveProvidersInput,
  fetchImpl: BridgeFetchLike = getGlobalFetch()
): Promise<BridgeSaveProvidersResponse> {
  const response = await fetchImpl(`${input.bridgeUrl.replace(/\/$/, "")}/v1/providers`, {
    method: "POST",
    headers: bridgeHeaders(input.bridgeToken),
    body: JSON.stringify({
      defaultProviderId: input.defaultProviderId,
      providers: input.providers
    })
  });
  const text = await response.text();
  const json = parseJson(text);
  if (!response.ok) {
    throw new Error(extractError(json) || `Local River save providers failed with status ${response.status}`);
  }
  return json as BridgeSaveProvidersResponse;
}

export async function testProviderViaBridge(
  input: BridgeTestProviderInput,
  fetchImpl: BridgeFetchLike = getGlobalFetch()
): Promise<BridgeTestProviderResponse> {
  const response = await fetchImpl(`${input.bridgeUrl.replace(/\/$/, "")}/v1/providers/test`, {
    method: "POST",
    headers: bridgeHeaders(input.bridgeToken),
    body: JSON.stringify({
      providerId: input.providerId,
      model: input.model,
      profile: input.profile
    })
  });
  const text = await response.text();
  const json = parseJson(text);
  if (!response.ok) {
    throw new Error(extractError(json) || `Local River test provider failed with status ${response.status}`);
  }
  return json as BridgeTestProviderResponse;
}

export type BridgeEventHandler = (event: MessageEvent<string>) => void;

export function createBridgeEventSource(bridgeUrl: string, bridgeToken: string | undefined, onMessage: BridgeEventHandler): { close(): void } | undefined {
  const EventSourceCtor = (globalThis as { EventSource?: typeof EventSource }).EventSource;
  if (!EventSourceCtor) {
    return undefined;
  }
  const url = new URL(`${bridgeUrl.replace(/\/$/, "")}/v1/events`);
  if (bridgeToken) {
    url.searchParams.set("token", bridgeToken);
  }
  const source = new EventSourceCtor(url.toString());
  source.addEventListener("agent-session-registered", onMessage);
  source.addEventListener("agent-session-launched", onMessage);
  source.addEventListener("agent-session-output", onMessage);
  source.addEventListener("agent-session-correction", onMessage);
  source.addEventListener("agent-session-exit", onMessage);
  source.addEventListener("agent-runtime-snapshot", onMessage);
  source.addEventListener("thread-timeline-appended", onMessage);
  source.addEventListener("bridge-status", onMessage);
  return source;
}

function parseJson(text: string): unknown {
  if (!text.trim()) {
    return undefined;
  }

  return JSON.parse(text) as unknown;
}

function extractError(json: unknown): string {
  if (!json || typeof json !== "object") {
    return "";
  }

  const error = (json as { error?: unknown }).error;
  return typeof error === "string" ? error : "";
}

function getGlobalFetch(): BridgeFetchLike {
  if (typeof globalThis.fetch !== "function") {
    throw new Error("fetch is not available in this runtime");
  }

  return globalThis.fetch as BridgeFetchLike;
}

function bridgeHeaders(token: string | undefined): Record<string, string> {
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}
