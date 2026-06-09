import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { evaluateAgentLaunchPolicy, evaluatePatternMiningPolicy } from "../../../src/core/channels";
import { buildProvider } from "../../../src/providers/providerRegistry";
import { createFetchHttpClient } from "../../../src/providers/fetchHttp";
import type { ModelProvider, ProviderMessage } from "../../../src/providers/types";
import { buildRiverMessages, sanitizeRiverSources } from "../../../src/services/contextBuilder";
import type { ContextSource, ProviderProfile, ProviderType } from "../../../src/types";
import { AgentProcessManager, type AgentOutputEvent, type ExternalAgentStatusUpdate, type LaunchAgentSessionInput } from "./agentProcessManager";
import {
  InMemoryBridgeAgentSessionRegistry,
  MarkdownBridgeAgentSessionRegistry,
  type BridgeAgentSessionRegistry,
  type RegisterBridgeAgentSessionInput
} from "./agentSessionRegistry";
import { MarkdownBridgeChannelStore, NoopBridgeChannelStore, type BridgeChannelStore } from "./channelStore";
import { persistBridgeConfig, type BridgeConfig } from "./config";
import { BridgeEventBus } from "./eventBus";
import { MarkdownBridgePatternStore, NoopBridgePatternStore, type BridgePatternStore } from "./patternStore";
import { MarkdownBridgeThreadTimelineStore, NoopBridgeThreadTimelineStore, type BridgeThreadTimelineStore } from "./threadTimelineStore";
import { createTimelineEventId } from "../../../src/core/timeline";
import type { RiverAgentCorrection, RiverAgentSession } from "../../../src/core/schema/agentSession";
import type { RiverThreadTimelineEvent } from "../../../src/core/schema/timeline";

export interface BridgeServerDependencies {
  providerFactory?: (profile: ProviderProfile) => ModelProvider;
  agentSessionRegistry?: BridgeAgentSessionRegistry;
  agentProcessManager?: AgentProcessManager;
  threadTimelineStore?: BridgeThreadTimelineStore;
  channelStore?: BridgeChannelStore;
  patternStore?: BridgePatternStore;
  eventBus?: BridgeEventBus;
}

interface AskRiverRequestBody {
  providerId?: string;
  model?: string;
  messages?: ProviderMessage[];
  threadMarkdown?: string;
  prompt?: string;
  sources?: ContextSource[];
  approvedPatterns?: Parameters<typeof buildRiverMessages>[0]["approvedPatterns"];
}

interface CorrectionRequestBody {
  message?: string;
  reviewer?: string;
  mode?: "comment" | "inject-next-turn" | "pause-for-review" | "stop";
}

interface CorrectionStatusRequestBody {
  status?: RiverAgentCorrection["status"];
}

interface ExternalAgentOutputRequestBody {
  stream?: AgentOutputEvent["stream"];
  text?: string;
  timestamp?: string;
}

interface ExternalAgentStatusRequestBody {
  status?: RiverAgentSession["status"];
  pid?: number;
  transport?: RiverAgentSession["transport"];
  injectionSupported?: boolean;
  changedFiles?: string[];
  testResult?: RiverAgentSession["testResult"];
  lastPrompt?: string;
}

interface AppendTimelineRequestBody {
  threadId?: string;
  event?: Partial<RiverThreadTimelineEvent>;
}

interface SaveProvidersRequestBody {
  defaultProviderId?: string;
  providers?: ProviderProfileInput[];
}

interface TestProviderRequestBody {
  providerId?: string;
  profile?: ProviderProfileInput;
  model?: string;
}

interface ProviderProfileInput {
  id?: string;
  type?: ProviderType;
  name?: string;
  baseUrl?: string;
  apiKey?: string;
  defaultModel?: string;
}

interface ResolvedAskRiverContext {
  messages: ProviderMessage[];
  sources: ContextSource[];
}

export async function startBridgeServer(config: BridgeConfig, dependencies: BridgeServerDependencies = {}): Promise<Server> {
  const resolvedDependencies: BridgeServerDependencies = {
    ...dependencies,
    agentSessionRegistry: dependencies.agentSessionRegistry ?? (await createDefaultAgentSessionRegistry(config)),
    threadTimelineStore: dependencies.threadTimelineStore ?? createDefaultThreadTimelineStore(config),
    channelStore: dependencies.channelStore ?? createDefaultChannelStore(config),
    patternStore: dependencies.patternStore ?? createDefaultPatternStore(config),
    eventBus: dependencies.eventBus ?? new BridgeEventBus()
  };
  resolvedDependencies.agentProcessManager ??= new AgentProcessManager({
    registry: getAgentSessionRegistry(resolvedDependencies),
    timelineStore: resolvedDependencies.threadTimelineStore,
    eventBus: resolvedDependencies.eventBus
  });
  await resolvedDependencies.channelStore?.ensureDefaultChannel();
  const server = createServer((request, response) => {
    void handleRequest(config, resolvedDependencies, request, response);
  });
  server.once("close", () => {
    void resolvedDependencies.agentProcessManager?.shutdown();
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(config.port, config.host, () => {
      server.off("error", reject);
      resolve();
    });
  });

  return server;
}

async function handleRequest(
  config: BridgeConfig,
  dependencies: BridgeServerDependencies,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  if (!applyCors(config, request, response)) {
    respondJson(response, 403, { error: "Origin is not allowed" });
    return;
  }

  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? `${config.host}:${config.port}`}`);
  if (request.method === "GET" && url.pathname === "/health") {
    respondJson(response, 200, { ok: true, name: "local-river-bridge" });
    return;
  }

  if (!isAuthorized(config, request, url)) {
    respondJson(response, 401, { error: "Unauthorized" });
    return;
  }

  const agentSessionRegistry = getAgentSessionRegistry(dependencies);
  if (request.method === "GET" && url.pathname === "/v1/bridge/status") {
    const channels = await getChannelStore(dependencies).list();
    respondJson(response, 200, {
      ok: true,
      defaultProviderId: config.defaultProviderId,
      providers: config.providers.map(toPublicProvider),
      channels,
      agentSessions: agentSessionRegistry.list()
    });
    return;
  }

  if (request.method === "GET" && url.pathname === "/v1/events") {
    handleEventsStream(getEventBus(dependencies), request, response, url);
    return;
  }

  if (request.method === "GET" && url.pathname === "/v1/channels") {
    respondJson(response, 200, { ok: true, channels: await getChannelStore(dependencies).list() });
    return;
  }

  if (request.method === "GET" && url.pathname === "/v1/providers") {
    respondJson(response, 200, {
      ok: true,
      defaultProviderId: config.defaultProviderId,
      providers: config.providers.map(toProviderSettingsSummary),
      writable: Boolean(config.configPath)
    });
    return;
  }

  if (request.method === "POST" && url.pathname === "/v1/providers") {
    await handleSaveProviders(config, getEventBus(dependencies), request, response);
    return;
  }

  if (request.method === "POST" && url.pathname === "/v1/providers/test") {
    await handleTestProvider(config, dependencies, request, response);
    return;
  }

  if (request.method === "POST" && url.pathname === "/v1/threads/timeline") {
    await handleAppendThreadTimeline(getThreadTimelineStore(dependencies), getEventBus(dependencies), request, response);
    return;
  }

  if (request.method === "GET" && url.pathname === "/v1/agent-sessions") {
    respondJson(response, 200, { ok: true, sessions: agentSessionRegistry.list() });
    return;
  }

  if (request.method === "POST" && url.pathname === "/v1/agent-sessions") {
    await handleRegisterAgentSession(agentSessionRegistry, getChannelStore(dependencies), getEventBus(dependencies), request, response);
    return;
  }

  if (request.method === "POST" && url.pathname === "/v1/agent-sessions/launch") {
    await handleLaunchAgentSession(getAgentProcessManager(dependencies), getChannelStore(dependencies), request, response);
    return;
  }

  const snapshotMatch = /^\/v1\/agent-sessions\/([^/]+)\/snapshot$/.exec(url.pathname);
  if (request.method === "GET" && snapshotMatch) {
    await handleAgentSessionSnapshot(getAgentProcessManager(dependencies), decodeURIComponent(snapshotMatch[1]), response);
    return;
  }

  const externalOutputMatch = /^\/v1\/agent-sessions\/([^/]+)\/output$/.exec(url.pathname);
  if (request.method === "POST" && externalOutputMatch) {
    await handleExternalAgentOutput(getAgentProcessManager(dependencies), decodeURIComponent(externalOutputMatch[1]), request, response);
    return;
  }

  const externalStatusMatch = /^\/v1\/agent-sessions\/([^/]+)\/status$/.exec(url.pathname);
  if (request.method === "POST" && externalStatusMatch) {
    await handleExternalAgentStatus(getAgentProcessManager(dependencies), decodeURIComponent(externalStatusMatch[1]), request, response);
    return;
  }

  const correctionStatusMatch = /^\/v1\/agent-sessions\/([^/]+)\/corrections\/([^/]+)\/status$/.exec(url.pathname);
  if (request.method === "POST" && correctionStatusMatch) {
    await handleAgentCorrectionStatus(
      agentSessionRegistry,
      getAgentProcessManager(dependencies),
      decodeURIComponent(correctionStatusMatch[1]),
      decodeURIComponent(correctionStatusMatch[2]),
      request,
      response
    );
    return;
  }

  const correctionMatch = /^\/v1\/agent-sessions\/([^/]+)\/corrections$/.exec(url.pathname);
  if (request.method === "GET" && correctionMatch) {
    await handleListAgentCorrections(agentSessionRegistry, decodeURIComponent(correctionMatch[1]), url, response);
    return;
  }

  if (request.method === "POST" && correctionMatch) {
    await handleAgentCorrection(
      agentSessionRegistry,
      getAgentProcessManager(dependencies),
      getEventBus(dependencies),
      decodeURIComponent(correctionMatch[1]),
      request,
      response
    );
    return;
  }

  if (request.method === "POST" && url.pathname === "/v1/river/ask") {
    await handleAskRiver(config, dependencies, request, response);
    return;
  }

  if (request.method === "GET" && url.pathname === "/v1/patterns/candidates") {
    await handlePatternCandidates(getChannelStore(dependencies), getPatternStore(dependencies), response);
    return;
  }

  if (request.method === "GET" && url.pathname === "/v1/patterns/approved") {
    respondJson(response, 200, { ok: true, patterns: await getPatternStore(dependencies).listApproved() });
    return;
  }

  if (request.method === "POST" && url.pathname === "/v1/patterns/approved") {
    await handleApprovePattern(getPatternStore(dependencies), request, response);
    return;
  }

  respondJson(response, 404, { error: "Not found" });
}

async function handleAgentSessionSnapshot(
  processManager: AgentProcessManager,
  sessionId: string,
  response: ServerResponse
): Promise<void> {
  try {
    const snapshot = await processManager.getSessionRuntimeSnapshot(sessionId);
    if (!snapshot) {
      respondJson(response, 404, { error: `Agent session not found: ${sessionId}` });
      return;
    }

    respondJson(response, 200, { ok: true, snapshot });
  } catch (error) {
    respondJson(response, 400, { error: error instanceof Error ? error.message : String(error) });
  }
}

async function handleExternalAgentOutput(
  processManager: AgentProcessManager,
  sessionId: string,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  try {
    const body = await readJsonBody<ExternalAgentOutputRequestBody>(request);
    const event = normalizeExternalOutputEvent(body);
    const recorded = await processManager.recordExternalOutput(sessionId, event);
    if (!recorded) {
      respondJson(response, 404, { error: `Agent session not found: ${sessionId}` });
      return;
    }

    respondJson(response, 200, { ok: true, event: recorded });
  } catch (error) {
    respondJson(response, 400, { error: error instanceof Error ? error.message : String(error) });
  }
}

async function handleExternalAgentStatus(
  processManager: AgentProcessManager,
  sessionId: string,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  try {
    const body = await readJsonBody<ExternalAgentStatusRequestBody>(request);
    const session = await processManager.updateExternalSessionStatus(sessionId, normalizeExternalStatusUpdate(body));
    if (!session) {
      respondJson(response, 404, { error: `Agent session not found: ${sessionId}` });
      return;
    }

    respondJson(response, 200, { ok: true, session });
  } catch (error) {
    respondJson(response, 400, { error: error instanceof Error ? error.message : String(error) });
  }
}

async function handleListAgentCorrections(
  registry: BridgeAgentSessionRegistry,
  sessionId: string,
  url: URL,
  response: ServerResponse
): Promise<void> {
  try {
    const record = registry.get(sessionId);
    if (!record) {
      respondJson(response, 404, { error: `Agent session not found: ${sessionId}` });
      return;
    }

    const status = url.searchParams.get("status");
    const corrections = status
      ? record.corrections.filter((correction) => correction.status === parseCorrectionStatusValue(status))
      : record.corrections;
    respondJson(response, 200, { ok: true, corrections });
  } catch (error) {
    respondJson(response, 400, { error: error instanceof Error ? error.message : String(error) });
  }
}

async function handleAgentCorrectionStatus(
  registry: BridgeAgentSessionRegistry,
  processManager: AgentProcessManager,
  sessionId: string,
  correctionId: string,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  try {
    const body = await readJsonBody<CorrectionStatusRequestBody>(request);
    const status = parseCorrectionStatusValue(body.status);
    const correction = await registry.updateCorrectionStatus(sessionId, correctionId, status);
    if (!correction) {
      respondJson(response, 404, { error: `Agent correction not found: ${correctionId}` });
      return;
    }

    if (status === "delivered" || status === "failed") {
      await processManager.recordExternalCorrectionDelivery(sessionId, correction.message, status === "delivered");
    }

    respondJson(response, 200, { ok: true, correction });
  } catch (error) {
    respondJson(response, 400, { error: error instanceof Error ? error.message : String(error) });
  }
}

async function createDefaultAgentSessionRegistry(config: BridgeConfig): Promise<BridgeAgentSessionRegistry> {
  if (!config.vaultPath) {
    return new InMemoryBridgeAgentSessionRegistry();
  }

  const registry = new MarkdownBridgeAgentSessionRegistry({
    vaultPath: config.vaultPath,
    riverRoot: config.riverRoot
  });
  await registry.hydrate();
  return registry;
}

function createDefaultThreadTimelineStore(config: BridgeConfig): BridgeThreadTimelineStore {
  return config.vaultPath ? new MarkdownBridgeThreadTimelineStore({ vaultPath: config.vaultPath }) : new NoopBridgeThreadTimelineStore();
}

function createDefaultChannelStore(config: BridgeConfig): BridgeChannelStore {
  return config.vaultPath ? new MarkdownBridgeChannelStore({ vaultPath: config.vaultPath, riverRoot: config.riverRoot }) : new NoopBridgeChannelStore();
}

function createDefaultPatternStore(config: BridgeConfig): BridgePatternStore {
  return config.vaultPath ? new MarkdownBridgePatternStore({ vaultPath: config.vaultPath, riverRoot: config.riverRoot }) : new NoopBridgePatternStore();
}

function getAgentSessionRegistry(dependencies: BridgeServerDependencies): BridgeAgentSessionRegistry {
  if (!dependencies.agentSessionRegistry) {
    throw new Error("Agent session registry was not initialized.");
  }

  return dependencies.agentSessionRegistry;
}

function getAgentProcessManager(dependencies: BridgeServerDependencies): AgentProcessManager {
  if (!dependencies.agentProcessManager) {
    throw new Error("Agent process manager was not initialized.");
  }

  return dependencies.agentProcessManager;
}

function getChannelStore(dependencies: BridgeServerDependencies): BridgeChannelStore {
  if (!dependencies.channelStore) {
    throw new Error("Channel store was not initialized.");
  }
  return dependencies.channelStore;
}

function getPatternStore(dependencies: BridgeServerDependencies): BridgePatternStore {
  if (!dependencies.patternStore) {
    throw new Error("Pattern store was not initialized.");
  }
  return dependencies.patternStore;
}

function getThreadTimelineStore(dependencies: BridgeServerDependencies): BridgeThreadTimelineStore {
  if (!dependencies.threadTimelineStore) {
    throw new Error("Thread timeline store was not initialized.");
  }
  return dependencies.threadTimelineStore;
}

function getEventBus(dependencies: BridgeServerDependencies): BridgeEventBus {
  if (!dependencies.eventBus) {
    throw new Error("Bridge event bus was not initialized.");
  }
  return dependencies.eventBus;
}

async function handleAskRiver(
  config: BridgeConfig,
  dependencies: BridgeServerDependencies,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  try {
    const body = await readJsonBody<AskRiverRequestBody>(request);
    const askContext = resolveAskRiverContext(body);
    const profile = findProvider(config, body.providerId ?? config.defaultProviderId);
    const model = body.model ?? profile.defaultModel;
    const provider = (dependencies.providerFactory ?? defaultProviderFactory)(profile);
    const result = await provider.complete({
      model,
      messages: askContext.messages,
      sources: askContext.sources
    });

    respondJson(response, 200, {
      text: result.text,
      providerId: profile.id,
      model,
      sources: askContext.sources
    });
  } catch (error) {
    respondJson(response, 400, { error: error instanceof Error ? error.message : String(error) });
  }
}

async function handleSaveProviders(
  config: BridgeConfig,
  eventBus: BridgeEventBus,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  try {
    const body = await readJsonBody<SaveProvidersRequestBody>(request);
    const providers = validateProviderProfiles(body.providers);
    const defaultProviderId = validateDefaultProviderId(body.defaultProviderId, providers);
    config.providers = providers;
    config.defaultProviderId = defaultProviderId;
    const persisted = await persistBridgeConfig(config);
    eventBus.publish("bridge-status", { ok: true });
    respondJson(response, 200, {
      ok: true,
      defaultProviderId: config.defaultProviderId,
      providers: config.providers.map(toProviderSettingsSummary),
      persisted
    });
  } catch (error) {
    respondJson(response, 400, { error: error instanceof Error ? error.message : String(error) });
  }
}

async function handleTestProvider(
  config: BridgeConfig,
  dependencies: BridgeServerDependencies,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  try {
    const body = await readJsonBody<TestProviderRequestBody>(request);
    const profile = body.profile ? validateProviderProfile(body.profile, config.providers) : findProvider(config, body.providerId ?? config.defaultProviderId);
    const model = body.model?.trim() || profile.defaultModel;
    const provider = (dependencies.providerFactory ?? defaultProviderFactory)(profile);
    const startedAt = Date.now();
    const result = await provider.complete({
      model,
      messages: [{ role: "user", content: "Reply with exactly: River provider test ok" }],
      sources: []
    });
    respondJson(response, 200, {
      ok: true,
      providerId: profile.id,
      model,
      latencyMs: Date.now() - startedAt,
      sample: result.text.slice(0, 160)
    });
  } catch (error) {
    respondJson(response, 400, { error: error instanceof Error ? error.message : String(error) });
  }
}

function defaultProviderFactory(profile: ProviderProfile): ModelProvider {
  return buildProvider(profile, { httpClient: createFetchHttpClient(fetch) });
}

async function handleRegisterAgentSession(
  registry: BridgeAgentSessionRegistry,
  channelStore: BridgeChannelStore,
  eventBus: BridgeEventBus,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  try {
    const body = await readJsonBody<RegisterBridgeAgentSessionInput>(request);
    validateRegisterAgentSessionBody(body);
    const channel = await channelStore.getChannelForThread(body.threadId);
    const policy = evaluateAgentLaunchPolicy(channel);
    if (!policy.allowed) {
      respondJson(response, 403, { error: policy.reason });
      return;
    }

    const session = await registry.register(body);
    eventBus.publish("agent-session-registered", { session });
    respondJson(response, 200, { ok: true, session });
  } catch (error) {
    respondJson(response, 400, { error: error instanceof Error ? error.message : String(error) });
  }
}

async function handleAppendThreadTimeline(
  timelineStore: BridgeThreadTimelineStore,
  eventBus: BridgeEventBus,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  try {
    const body = await readJsonBody<AppendTimelineRequestBody>(request);
    if (!body || typeof body.threadId !== "string" || body.threadId.trim().length === 0) {
      throw new Error("threadId is required.");
    }

    const event = normalizeTimelineEvent(body.event);
    await timelineStore.append(body.threadId, event);
    eventBus.publish("thread-timeline-appended", { threadId: body.threadId, event });
    respondJson(response, 200, { ok: true, threadId: body.threadId, event });
  } catch (error) {
    respondJson(response, 400, { error: error instanceof Error ? error.message : String(error) });
  }
}

function normalizeTimelineEvent(input: Partial<RiverThreadTimelineEvent> | undefined): RiverThreadTimelineEvent {
  if (!input || typeof input !== "object") {
    throw new Error("event is required.");
  }
  const timestamp = typeof input.timestamp === "string" && input.timestamp.trim() ? input.timestamp : new Date().toISOString();
  const actor = typeof input.actor === "string" && input.actor.trim() ? input.actor.trim() : "River";
  const summary = typeof input.summary === "string" && input.summary.trim() ? input.summary.trim() : undefined;

  if (input.type === "decision") {
    const topic = requireText((input as Partial<Extract<RiverThreadTimelineEvent, { type: "decision" }>>).topic, "decision.topic");
    const decision = requireText((input as Partial<Extract<RiverThreadTimelineEvent, { type: "decision" }>>).decision, "decision.decision");
    const status = parseDecisionStatus((input as Partial<Extract<RiverThreadTimelineEvent, { type: "decision" }>>).status);
    return {
      id: normalizeTimelineId(input.id, "decision", timestamp),
      type: "decision",
      timestamp,
      actor,
      ...(summary ? { summary } : {}),
      topic,
      decision,
      status
    };
  }

  if (input.type === "action") {
    const text = requireText((input as Partial<Extract<RiverThreadTimelineEvent, { type: "action" }>>).text, "action.text");
    const status = parseActionStatus((input as Partial<Extract<RiverThreadTimelineEvent, { type: "action" }>>).status);
    const owner = optionalText((input as Partial<Extract<RiverThreadTimelineEvent, { type: "action" }>>).owner);
    return {
      id: normalizeTimelineId(input.id, "action", timestamp),
      type: "action",
      timestamp,
      actor,
      ...(summary ? { summary } : {}),
      text,
      status,
      ...(owner ? { owner } : {})
    };
  }

  if (input.type === "status-change") {
    const to = requireText((input as Partial<Extract<RiverThreadTimelineEvent, { type: "status-change" }>>).to, "status-change.to");
    const from = optionalText((input as Partial<Extract<RiverThreadTimelineEvent, { type: "status-change" }>>).from);
    return {
      id: normalizeTimelineId(input.id, "status-change", timestamp),
      type: "status-change",
      timestamp,
      actor,
      ...(summary ? { summary } : {}),
      to,
      ...(from ? { from } : {})
    };
  }

  throw new Error("Only decision, action, and status-change timeline events can be appended through this endpoint.");
}

function normalizeTimelineId(id: unknown, type: RiverThreadTimelineEvent["type"], timestamp: string): string {
  return typeof id === "string" && id.trim() ? id.trim() : createTimelineEventId(type, timestamp);
}

function requireText(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} is required.`);
  }
  return value.trim();
}

function optionalText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function parseDecisionStatus(value: unknown): Extract<RiverThreadTimelineEvent, { type: "decision" }>["status"] {
  return value === "accepted" || value === "rejected" || value === "superseded" ? value : "proposed";
}

function parseActionStatus(value: unknown): Extract<RiverThreadTimelineEvent, { type: "action" }>["status"] {
  return value === "blocked" || value === "done" ? value : "open";
}

async function handleLaunchAgentSession(
  processManager: AgentProcessManager,
  channelStore: BridgeChannelStore,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  try {
    const body = await readJsonBody<LaunchAgentSessionInput>(request);
    validateLaunchAgentSessionBody(body);
    const channel = await channelStore.getChannelForThread(body.threadId);
    const policy = evaluateAgentLaunchPolicy(channel);
    if (!policy.allowed) {
      respondJson(response, 403, { error: policy.reason });
      return;
    }
    respondJson(response, 200, { ok: true, managed: await processManager.launch(body) });
  } catch (error) {
    respondJson(response, 400, { error: error instanceof Error ? error.message : String(error) });
  }
}

async function handleAgentCorrection(
  registry: BridgeAgentSessionRegistry,
  processManager: AgentProcessManager,
  eventBus: BridgeEventBus,
  sessionId: string,
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  try {
    const body = await readJsonBody<CorrectionRequestBody>(request);
    if (typeof body.message !== "string" || body.message.trim().length === 0) {
      throw new Error("Correction message is required.");
    }

    const correction = await registry.submitCorrection({
      sessionId,
      message: body.message,
      reviewer: body.reviewer,
      mode: body.mode
    });
    const delivered = await processManager.injectCorrection(sessionId, body.message);
    const updatedCorrection = delivered ? await registry.updateCorrectionStatus(sessionId, correction.id, "delivered") : correction;
    eventBus.publish("agent-session-correction", { sessionId, delivered });

    respondJson(response, 200, {
      ok: true,
      delivered,
      correction: updatedCorrection ?? correction
    });
  } catch (error) {
    respondJson(response, 400, { error: error instanceof Error ? error.message : String(error) });
  }
}

async function handlePatternCandidates(channelStore: BridgeChannelStore, patternStore: BridgePatternStore, response: ServerResponse): Promise<void> {
  const channels = await channelStore.list();
  const blockedChannels = channels.filter((channel) => !evaluatePatternMiningPolicy(channel).allowed).map((channel) => channel.id);
  const candidates = await patternStore.listCandidates();
  respondJson(response, 200, { ok: true, blockedChannels, candidates });
}

async function handleApprovePattern(patternStore: BridgePatternStore, request: IncomingMessage, response: ServerResponse): Promise<void> {
  try {
    const body = await readJsonBody<{ title?: string; sourceThread?: string; evidence?: string; approvedBy?: string }>(request);
    if (typeof body.title !== "string" || typeof body.sourceThread !== "string" || typeof body.evidence !== "string") {
      throw new Error("title, sourceThread, and evidence are required.");
    }

    respondJson(response, 200, {
      ok: true,
      pattern: await patternStore.approve({
        title: body.title,
        sourceThread: body.sourceThread,
        evidence: body.evidence,
        approvedBy: body.approvedBy
      })
    });
  } catch (error) {
    respondJson(response, 400, { error: error instanceof Error ? error.message : String(error) });
  }
}

function validateRegisterAgentSessionBody(body: RegisterBridgeAgentSessionInput): void {
  if (!body || typeof body !== "object") {
    throw new Error("Agent session body is required.");
  }
  if (typeof body.repo !== "string" || body.repo.trim().length === 0) {
    throw new Error("Agent session repo is required.");
  }
  if (typeof body.threadId !== "string" || body.threadId.trim().length === 0) {
    throw new Error("Agent session threadId is required.");
  }
}

function validateLaunchAgentSessionBody(body: LaunchAgentSessionInput): void {
  if (!body || typeof body !== "object") {
    throw new Error("Launch body is required.");
  }
  if (!["codex", "claude-code", "generic-cli"].includes(body.agentType)) {
    throw new Error("agentType must be codex, claude-code, or generic-cli.");
  }
  if (typeof body.repo !== "string" || body.repo.trim().length === 0) {
    throw new Error("Launch repo is required.");
  }
  if (typeof body.worktree !== "string" || body.worktree.trim().length === 0) {
    throw new Error("Launch worktree is required.");
  }
  if (typeof body.threadId !== "string" || body.threadId.trim().length === 0) {
    throw new Error("Launch threadId is required.");
  }
  if (body.command !== undefined && (typeof body.command !== "string" || body.command.trim().length === 0)) {
    throw new Error("Launch command must be a non-empty string.");
  }
  if (body.args !== undefined && (!Array.isArray(body.args) || body.args.some((arg) => typeof arg !== "string"))) {
    throw new Error("Launch args must be an array of strings.");
  }
  if (body.transport !== undefined && !["auto", "pty", "stdio"].includes(body.transport)) {
    throw new Error("Launch transport must be auto, pty, or stdio.");
  }
}

function normalizeExternalOutputEvent(body: ExternalAgentOutputRequestBody): AgentOutputEvent {
  if (!body || typeof body !== "object") {
    throw new Error("Agent output body is required.");
  }
  if (typeof body.text !== "string") {
    throw new Error("Agent output text is required.");
  }

  return {
    stream: parseOutputStream(body.stream),
    text: body.text,
    timestamp: typeof body.timestamp === "string" && body.timestamp.trim() ? body.timestamp.trim() : new Date().toISOString()
  };
}

function normalizeExternalStatusUpdate(body: ExternalAgentStatusRequestBody): ExternalAgentStatusUpdate {
  if (!body || typeof body !== "object") {
    throw new Error("Agent status body is required.");
  }

  return {
    status: parseAgentStatusValue(body.status),
    ...(body.pid !== undefined ? { pid: parseOptionalFiniteNumber(body.pid, "pid") } : {}),
    ...(body.transport !== undefined ? { transport: parseAgentTransport(body.transport) } : {}),
    ...(body.injectionSupported !== undefined ? { injectionSupported: parseBooleanValue(body.injectionSupported, "injectionSupported") } : {}),
    ...(body.changedFiles !== undefined ? { changedFiles: parseStringArray(body.changedFiles, "changedFiles") } : {}),
    ...(body.testResult !== undefined ? { testResult: parseTestResultValue(body.testResult) } : {}),
    ...(typeof body.lastPrompt === "string" && body.lastPrompt.trim() ? { lastPrompt: body.lastPrompt.trim() } : {})
  };
}

function parseOutputStream(value: unknown): AgentOutputEvent["stream"] {
  if (value === undefined) {
    return "terminal";
  }
  if (value === "stdout" || value === "stderr" || value === "terminal" || value === "river") {
    return value;
  }
  throw new Error("Agent output stream must be stdout, stderr, terminal, or river.");
}

function parseAgentStatusValue(value: unknown): RiverAgentSession["status"] {
  if (
    value === "queued" ||
    value === "running" ||
    value === "waiting-review" ||
    value === "paused" ||
    value === "completed" ||
    value === "failed" ||
    value === "cancelled"
  ) {
    return value;
  }
  throw new Error("Agent status must be queued, running, waiting-review, paused, completed, failed, or cancelled.");
}

function parseAgentTransport(value: unknown): RiverAgentSession["transport"] {
  if (value === "pty" || value === "stdio") {
    return value;
  }
  throw new Error("Agent transport must be pty or stdio.");
}

function parseCorrectionStatusValue(value: unknown): RiverAgentCorrection["status"] {
  if (value === "queued" || value === "delivered" || value === "acknowledged" || value === "failed") {
    return value;
  }
  throw new Error("Correction status must be queued, delivered, acknowledged, or failed.");
}

function parseTestResultValue(value: unknown): RiverAgentSession["testResult"] {
  if (value === "unknown" || value === "passed" || value === "failed") {
    return value;
  }
  throw new Error("Agent testResult must be unknown, passed, or failed.");
}

function parseOptionalFiniteNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Agent ${label} must be a finite number.`);
  }
  return value;
}

function parseBooleanValue(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`Agent ${label} must be a boolean.`);
  }
  return value;
}

function parseStringArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error(`Agent ${label} must be an array of strings.`);
  }
  return value;
}

function applyCors(config: BridgeConfig, request: IncomingMessage, response: ServerResponse): boolean {
  const origin = request.headers.origin;
  response.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  response.setHeader("Vary", "Origin");
  if (!origin) {
    return true;
  }

  if (!config.allowedOrigins.includes("*") && !config.allowedOrigins.includes(origin)) {
    return false;
  }

  response.setHeader("Access-Control-Allow-Origin", config.allowedOrigins.includes("*") ? "*" : origin);
  return true;
}

function isAuthorized(config: BridgeConfig, request: IncomingMessage, url: URL): boolean {
  if (!config.authToken) {
    return true;
  }

  if (request.headers.authorization === `Bearer ${config.authToken}`) {
    return true;
  }

  return url.pathname === "/v1/events" && url.searchParams.get("token") === config.authToken;
}

function handleEventsStream(eventBus: BridgeEventBus, request: IncomingMessage, response: ServerResponse, url: URL): void {
  response.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no"
  });

  const lastEventId = Number.parseInt(String(request.headers["last-event-id"] ?? url.searchParams.get("lastEventId") ?? "0"), 10);
  writeSse(response, "bridge-status", { ok: true }, 0);
  for (const event of eventBus.listSince(Number.isFinite(lastEventId) ? lastEventId : 0)) {
    writeSse(response, event.type, event.payload, event.id);
  }

  const unsubscribe = eventBus.subscribe((event) => {
    writeSse(response, event.type, event.payload, event.id);
  });
  const heartbeat = setInterval(() => {
    response.write(": heartbeat\n\n");
  }, 15000);

  request.on("close", () => {
    clearInterval(heartbeat);
    unsubscribe();
    response.end();
  });
}

function writeSse(response: ServerResponse, event: string, data: unknown, id?: number): void {
  if (id !== undefined) {
    response.write(`id: ${id}\n`);
  }
  response.write(`event: ${event}\n`);
  response.write(`data: ${JSON.stringify(data)}\n\n`);
}

function findProvider(config: BridgeConfig, providerId: string): ProviderProfile {
  const profile = config.providers.find((candidate) => candidate.id === providerId);
  if (!profile) {
    throw new Error(`Provider not configured: ${providerId}`);
  }

  return profile;
}

function toPublicProvider(profile: ProviderProfile): Omit<ProviderProfile, "apiKey"> {
  return {
    id: profile.id,
    type: profile.type,
    name: profile.name,
    ...(profile.baseUrl ? { baseUrl: profile.baseUrl } : {}),
    defaultModel: profile.defaultModel
  };
}

function toProviderSettingsSummary(profile: ProviderProfile): Omit<ProviderProfile, "apiKey"> & { hasApiKey: boolean; apiKeyPreview?: string } {
  return {
    id: profile.id,
    type: profile.type,
    name: profile.name,
    ...(profile.baseUrl ? { baseUrl: profile.baseUrl } : {}),
    defaultModel: profile.defaultModel,
    hasApiKey: profile.apiKey.trim().length > 0,
    ...(profile.apiKey.trim() ? { apiKeyPreview: maskApiKey(profile.apiKey) } : {})
  };
}

function maskApiKey(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 8) {
    return "********";
  }
  return `${trimmed.slice(0, 4)}...${trimmed.slice(-4)}`;
}

function validateProviderProfiles(input: ProviderProfileInput[] | undefined): ProviderProfile[] {
  if (!Array.isArray(input) || input.length === 0) {
    throw new Error("providers must be a non-empty array.");
  }

  const providers = input.map((profile) => validateProviderProfile(profile));
  const ids = new Set<string>();
  for (const provider of providers) {
    if (ids.has(provider.id)) {
      throw new Error(`Duplicate provider id: ${provider.id}`);
    }
    ids.add(provider.id);
  }
  return providers;
}

function validateProviderProfile(input: ProviderProfileInput, existingProviders: ProviderProfile[] = []): ProviderProfile {
  if (!input || typeof input !== "object") {
    throw new Error("Provider profile is required.");
  }
  const id = requireProviderText(input.id, "provider.id");
  const existing = existingProviders.find((provider) => provider.id === id);
  const type = parseProviderType(input.type ?? existing?.type);
  const name = requireProviderText(input.name ?? existing?.name, "provider.name");
  const defaultModel = requireProviderText(input.defaultModel ?? existing?.defaultModel, "provider.defaultModel");
  const apiKey = normalizeOptionalProviderText(input.apiKey) ?? existing?.apiKey ?? "";
  const baseUrl = normalizeOptionalProviderText(input.baseUrl ?? existing?.baseUrl);
  if (!apiKey) {
    throw new Error(`provider.apiKey is required for ${id}.`);
  }

  return {
    id,
    type,
    name,
    ...(baseUrl ? { baseUrl } : {}),
    apiKey,
    defaultModel
  };
}

function validateDefaultProviderId(input: string | undefined, providers: ProviderProfile[]): string {
  const defaultProviderId = normalizeOptionalProviderText(input) ?? providers[0]?.id;
  if (!defaultProviderId || !providers.some((provider) => provider.id === defaultProviderId)) {
    throw new Error("defaultProviderId must match one of the providers.");
  }
  return defaultProviderId;
}

function parseProviderType(value: unknown): ProviderType {
  if (value === "openai-compatible" || value === "anthropic" || value === "gemini") {
    return value;
  }
  throw new Error("provider.type must be openai-compatible, anthropic, or gemini.");
}

function requireProviderText(value: unknown, label: string): string {
  const normalized = normalizeOptionalProviderText(value);
  if (!normalized) {
    throw new Error(`${label} is required.`);
  }
  return normalized;
}

function normalizeOptionalProviderText(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const normalized = value.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
  return normalized ? normalized : undefined;
}

function validateMessages(messages: ProviderMessage[] | undefined): ProviderMessage[] {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new Error("messages must be a non-empty array when threadMarkdown and prompt are not provided");
  }

  for (const message of messages) {
    if (!["system", "user", "assistant"].includes(message.role) || typeof message.content !== "string") {
      throw new Error("messages must contain provider-compatible role/content entries");
    }
  }

  return messages;
}

function resolveAskRiverContext(body: AskRiverRequestBody): ResolvedAskRiverContext {
  const sources = validateSources(body.sources);
  const sanitizedSources = sanitizeRiverSources(sources);
  const hasStructuredContext = body.threadMarkdown !== undefined || body.prompt !== undefined;

  if (!hasStructuredContext) {
    return {
      messages: validateMessages(body.messages),
      sources: sanitizedSources
    };
  }

  if (typeof body.threadMarkdown !== "string") {
    throw new Error("threadMarkdown must be a string");
  }

  if (typeof body.prompt !== "string" || body.prompt.trim().length === 0) {
    throw new Error("prompt must be a non-empty string");
  }

  return {
    messages: buildRiverMessages({
      threadMarkdown: body.threadMarkdown,
      prompt: body.prompt,
      sources,
      approvedPatterns: body.approvedPatterns
    }),
    sources: sanitizedSources
  };
}

function validateSources(sources: ContextSource[] | undefined): ContextSource[] {
  if (sources === undefined) {
    return [];
  }

  if (!Array.isArray(sources)) {
    throw new Error("sources must be an array");
  }

  for (const source of sources) {
    if (
      !source ||
      typeof source !== "object" ||
      typeof source.path !== "string" ||
      typeof source.title !== "string" ||
      typeof source.excerpt !== "string" ||
      typeof source.score !== "number" ||
      !Number.isFinite(source.score)
    ) {
      throw new Error("sources must contain path/title/score/excerpt entries");
    }
  }

  return sources;
}

async function readJsonBody<T>(request: IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buffer.byteLength;
    if (totalBytes > 1_000_000) {
      throw new Error("Request body is too large");
    }
    chunks.push(buffer);
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw.trim()) {
    throw new Error("Request body is required");
  }

  return JSON.parse(raw) as T;
}

function respondJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}
