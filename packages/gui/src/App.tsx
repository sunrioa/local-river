import React, { useEffect, useMemo, useState } from "react";
import {
  Bot,
  CheckCircle2,
  CircleDashed,
  ClipboardList,
  FolderOpen,
  GitBranch,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  TerminalSquare,
  Trash2
} from "lucide-react";
import { createTimelineEventId } from "../../../src/core/timeline";
import type { RiverThreadTimelineEvent } from "../../../src/core/schema/timeline";
import type {
  BridgeAgentRuntimeSnapshot,
  BridgeApprovedPattern,
  BridgePatternCandidate,
  BridgeProviderSettingsSummary,
  BridgeStatus
} from "./bridgeClient";
import type { ProviderType } from "../../../src/types";
import { buildGuiStateFromVaultIndex, toGuiTaskId, type RiverGuiVaultIndex } from "./guiVaultAdapter";
import {
  createGuiPreviewState,
  type RiverGuiActionStatus,
  type RiverGuiAgentStatus,
  type RiverGuiAgentSession,
  type RiverGuiTask,
  type RiverGuiTaskStatus,
  type RiverGuiTurn
} from "./guiPreviewModel";
import { getGuiCopy, type RiverGuiLanguage } from "./i18n";
import { persistGuiRiverTurn, persistGuiTaskProvider, persistGuiTimelineEvent, syncGuiOpenActionsIndex } from "./threadPersistence";
import { normalizeBridgeUrl, readGuiSettings, writeGuiSettings, type RiverGuiSettingsStorage } from "./guiSettings";
import { browserGuiVaultStore, type RiverGuiVaultStore } from "./guiVaultStore";
import { bridgeHttpRiverClient, type RiverGuiRiverClient } from "./guiRiverClient";
import "./styles.css";

export interface RiverGuiAppProps {
  initialLanguage?: RiverGuiLanguage;
  initialVaultIndex?: RiverGuiVaultIndex;
  initialBridgeStatus?: BridgeStatus;
  vaultStore?: RiverGuiVaultStore;
  riverClient?: RiverGuiRiverClient;
  settingsStorage?: RiverGuiSettingsStorage;
}

type SideMode = "context" | "actions" | "record" | "patterns";
type BridgeConnectionState = "checking" | "online" | "offline";
type TimelineComposerType = "decision" | "action" | "status-change";
type ProviderDraft = BridgeProviderSettingsSummary & { apiKey: string };
type RiverManagedBridgeStatusState = Awaited<ReturnType<NonNullable<RiverGuiRiverClient["getManagedBridgeStatus"]>>>;

export function RiverGuiApp({
  initialLanguage = "en",
  initialVaultIndex,
  initialBridgeStatus,
  vaultStore = browserGuiVaultStore,
  riverClient = bridgeHttpRiverClient,
  settingsStorage
}: RiverGuiAppProps): React.ReactElement {
  const [language, setLanguage] = useState<RiverGuiLanguage>(initialLanguage);
  const [selectedTaskId, setSelectedTaskId] = useState("provider-routing");
  const [prompt, setPrompt] = useState("Should River use OpenAI for this task?");
  const [contextPrompt, setContextPrompt] = useState("Should River use OpenAI for this task?");
  const [mode, setMode] = useState<SideMode>("context");
  const [guiSettings, setGuiSettings] = useState(() => readGuiSettings(settingsStorage));
  const [bridgeUrlDraft, setBridgeUrlDraft] = useState(guiSettings.bridgeUrl);
  const [bridgeTokenDraft, setBridgeTokenDraft] = useState(guiSettings.bridgeToken ?? "");
  const [vaultPathDraft, setVaultPathDraft] = useState(guiSettings.vaultPath ?? "");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [providerDrafts, setProviderDrafts] = useState<ProviderDraft[]>([]);
  const [providerSettingsWritable, setProviderSettingsWritable] = useState(false);
  const [providerDefaultDraftId, setProviderDefaultDraftId] = useState(initialBridgeStatus?.defaultProviderId ?? "");
  const [loadingProviderSettings, setLoadingProviderSettings] = useState(false);
  const [savingProviders, setSavingProviders] = useState(false);
  const [testingProviderId, setTestingProviderId] = useState<string | undefined>();
  const [providerTestResults, setProviderTestResults] = useState<Record<string, string>>({});
  const [taskComposerOpen, setTaskComposerOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [creatingTask, setCreatingTask] = useState(false);
  const [vaultIndex, setVaultIndex] = useState<RiverGuiVaultIndex | undefined>(initialVaultIndex);
  const [vaultHandle, setVaultHandle] = useState<unknown>();
  const [loading, setLoading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [previewingContext, setPreviewingContext] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | undefined>();
  const [bridgeTurn, setBridgeTurn] = useState<RiverGuiTurn | undefined>();
  const [bridgeStatus, setBridgeStatus] = useState<BridgeStatus | undefined>(initialBridgeStatus);
  const [bridgeConnection, setBridgeConnection] = useState<BridgeConnectionState>(initialBridgeStatus ? "online" : "checking");
  const [selectedBridgeProviderId, setSelectedBridgeProviderId] = useState(initialBridgeStatus?.defaultProviderId);
  const [selectedBridgeModel, setSelectedBridgeModel] = useState(
    initialBridgeStatus?.providers.find((provider) => provider.id === initialBridgeStatus.defaultProviderId)?.defaultModel ?? ""
  );
  const [selectedAgentSessionId, setSelectedAgentSessionId] = useState<string | undefined>();
  const [agentCorrectionPrompt, setAgentCorrectionPrompt] = useState("");
  const [sendingCorrection, setSendingCorrection] = useState(false);
  const [launchingAgent, setLaunchingAgent] = useState(false);
  const [launchAgentType, setLaunchAgentType] = useState<"codex" | "claude-code" | "generic-cli">("codex");
  const [launchCommand, setLaunchCommand] = useState("codex");
  const [launchArgs, setLaunchArgs] = useState("");
  const [launchTransport, setLaunchTransport] = useState<"auto" | "pty" | "stdio">("pty");
  const [launchWorktree, setLaunchWorktree] = useState("");
  const [launchInitialPrompt, setLaunchInitialPrompt] = useState("");
  const [agentRuntimeSnapshot, setAgentRuntimeSnapshot] = useState<BridgeAgentRuntimeSnapshot | undefined>();
  const [agentRuntimeError, setAgentRuntimeError] = useState<string | undefined>();
  const [timelineComposerType, setTimelineComposerType] = useState<TimelineComposerType>("decision");
  const [timelineActor, setTimelineActor] = useState("reviewer");
  const [decisionTopic, setDecisionTopic] = useState("");
  const [decisionBody, setDecisionBody] = useState("");
  const [decisionStatus, setDecisionStatus] = useState<Extract<RiverThreadTimelineEvent, { type: "decision" }>["status"]>("accepted");
  const [actionText, setActionText] = useState("");
  const [actionOwner, setActionOwner] = useState("");
  const [actionStatus, setActionStatus] = useState<Extract<RiverThreadTimelineEvent, { type: "action" }>["status"]>("open");
  const [statusFrom, setStatusFrom] = useState("");
  const [statusTo, setStatusTo] = useState("active");
  const [recordingTimeline, setRecordingTimeline] = useState(false);
  const [patternCandidates, setPatternCandidates] = useState<BridgePatternCandidate[]>([]);
  const [approvedPatterns, setApprovedPatterns] = useState<BridgeApprovedPattern[]>([]);
  const [blockedPatternChannels, setBlockedPatternChannels] = useState<string[]>([]);
  const [loadingPatterns, setLoadingPatterns] = useState(false);
  const [approvingPatternKey, setApprovingPatternKey] = useState<string | undefined>();
  const [patternReviewer, setPatternReviewer] = useState("reviewer");
  const [managedBridgeStatus, setManagedBridgeStatus] = useState<RiverManagedBridgeStatusState | undefined>();
  const [managingBridge, setManagingBridge] = useState<"starting" | "stopping" | undefined>();
  const copy = getGuiCopy(language);
  const state = useMemo(
    () =>
      vaultIndex
        ? buildGuiStateFromVaultIndex({
            index: vaultIndex,
            selectedTaskId,
            prompt: contextPrompt,
            language
          })
        : createGuiPreviewState(selectedTaskId),
    [vaultIndex, selectedTaskId, contextPrompt, language]
  );
  const canLoadVault = vaultStore.canPickVault();
  const displayedTurns = bridgeTurn ? [...state.threadTurns, bridgeTurn] : state.threadTurns;
  const bridgeProviders = bridgeStatus?.providers ?? [];
  const selectedBridgeProvider =
    bridgeProviders.find((provider) => provider.id === selectedBridgeProviderId) ?? bridgeProviders[0];
  const selectedModel = selectedBridgeModel || selectedBridgeProvider?.defaultModel || "";
  const agentSessions = useMemo(
    () => mergeAgentSessions(state.agentSessions, bridgeStatus?.agentSessions ?? []),
    [state.agentSessions, bridgeStatus?.agentSessions]
  );
  const channelTaskGroups = useMemo(() => groupTasksByChannel(state.tasks, state.channels), [state.channels, state.tasks]);
  const selectedAgentSession =
    agentSessions.find((session) => session.id === selectedAgentSessionId) ?? agentSessions[0];

  useEffect(() => {
    if (!settingsOpen) {
      return;
    }

    let mounted = true;
    setLoadingProviderSettings(true);
    void riverClient
      .getProviderSettings(guiSettings.bridgeUrl, guiSettings.bridgeToken)
      .then((settings) => {
        if (!mounted) {
          return;
        }
        setProviderDrafts(settings.providers.map(toProviderDraft));
        setProviderDefaultDraftId(settings.defaultProviderId);
        setProviderSettingsWritable(settings.writable);
        setProviderTestResults({});
      })
      .catch((reason: unknown) => {
        if (!mounted) {
          return;
        }
        setProviderDrafts(bridgeProviders.map((provider) => toProviderDraft({ ...provider, hasApiKey: false })));
        setProviderDefaultDraftId(bridgeStatus?.defaultProviderId ?? bridgeProviders[0]?.id ?? "");
        setProviderSettingsWritable(false);
        setError(reason instanceof Error ? reason.message : String(reason));
      })
      .finally(() => {
        if (mounted) {
          setLoadingProviderSettings(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [bridgeProviders, bridgeStatus?.defaultProviderId, guiSettings.bridgeToken, guiSettings.bridgeUrl, riverClient, settingsOpen]);

  useEffect(() => {
    if (!settingsOpen || !riverClient.getManagedBridgeStatus) {
      return;
    }

    let mounted = true;
    void riverClient
      .getManagedBridgeStatus()
      .then((status) => {
        if (mounted) {
          setManagedBridgeStatus(status);
        }
      })
      .catch((reason: unknown) => {
        if (mounted) {
          setManagedBridgeStatus({
            available: true,
            running: false,
            bridgeUrl: guiSettings.bridgeUrl,
            error: reason instanceof Error ? reason.message : String(reason)
          });
        }
      });

    return () => {
      mounted = false;
    };
  }, [guiSettings.bridgeUrl, riverClient, settingsOpen]);

  useEffect(() => {
    if (!selectedAgentSession) {
      setAgentRuntimeSnapshot(undefined);
      setAgentRuntimeError(undefined);
      return;
    }

    let mounted = true;
    const refreshSnapshot = async () => {
      try {
        const response = await riverClient.getAgentRuntimeSnapshot(guiSettings.bridgeUrl, selectedAgentSession.id, guiSettings.bridgeToken);
        if (!mounted) {
          return;
        }
        setAgentRuntimeSnapshot(response.snapshot);
        setAgentRuntimeError(undefined);
      } catch (reason: unknown) {
        if (!mounted) {
          return;
        }
        setAgentRuntimeSnapshot(undefined);
        setAgentRuntimeError(reason instanceof Error ? reason.message : String(reason));
      }
    };

    void refreshSnapshot();
    const interval = window.setInterval(() => void refreshSnapshot(), 2000);
    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, [guiSettings.bridgeToken, guiSettings.bridgeUrl, riverClient, selectedAgentSession?.id]);

  useEffect(() => {
    let mounted = true;
    setBridgeConnection("checking");
    setBridgeStatus(undefined);
    const refreshStatus = async () => {
      try {
        const status = await riverClient.getStatus(guiSettings.bridgeUrl, guiSettings.bridgeToken);
        if (!mounted) {
          return;
        }
        setBridgeStatus(status);
        setBridgeConnection("online");
        setSelectedBridgeProviderId((current) => current ?? status.defaultProviderId);
        setSelectedBridgeModel((current) => {
          const defaultProvider = status.providers.find((provider) => provider.id === status.defaultProviderId);
          return current || defaultProvider?.defaultModel || "";
        });
      } catch {
        if (mounted) {
          setBridgeConnection("offline");
        }
      }
    };

    void refreshStatus();
    const interval = window.setInterval(() => void refreshStatus(), 3000);

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, [guiSettings.bridgeToken, guiSettings.bridgeUrl, riverClient]);

  useEffect(() => {
    const source = riverClient.createEventSource(guiSettings.bridgeUrl, guiSettings.bridgeToken, () => {
      void riverClient.getStatus(guiSettings.bridgeUrl, guiSettings.bridgeToken).then((status) => {
        setBridgeStatus(status);
        setBridgeConnection("online");
      });
      if (selectedAgentSession?.id) {
        void riverClient
          .getAgentRuntimeSnapshot(guiSettings.bridgeUrl, selectedAgentSession.id, guiSettings.bridgeToken)
          .then((snapshot) => setAgentRuntimeSnapshot(snapshot.snapshot))
          .catch(() => undefined);
      }
    });
    return () => source?.close();
  }, [guiSettings.bridgeToken, guiSettings.bridgeUrl, riverClient, selectedAgentSession?.id]);

  useEffect(() => {
    if (mode !== "patterns" || bridgeConnection !== "online") {
      return;
    }

    void refreshPatterns();
  }, [bridgeConnection, mode]);

  async function loadVault(): Promise<void> {
    setLoading(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const loaded = await vaultStore.pickVault();
      setVaultHandle(loaded.handle);
      setVaultIndex(loaded.index);
      setSelectedTaskId(loaded.index.threads[0] ? toGuiTaskId(loaded.index.threads[0].path) : "no-river-threads");
      const updatedSettings = writeGuiSettings({ ...guiSettings, vaultPath: loaded.index.vaultPath }, settingsStorage);
      setGuiSettings(updatedSettings);
      setVaultPathDraft(updatedSettings.vaultPath ?? "");
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setLoading(false);
    }
  }

  async function refreshVault(): Promise<void> {
    if (!vaultHandle) {
      await loadVault();
      return;
    }

    setLoading(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const loaded = await vaultStore.reloadVault(vaultHandle);
      setVaultIndex(loaded);
      setSelectedTaskId((current) => (loaded.threads.some((thread) => toGuiTaskId(thread.path) === current) ? current : toGuiTaskId(loaded.threads[0]?.path ?? "")));
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setLoading(false);
    }
  }

  async function previewContext(): Promise<void> {
    setPreviewingContext(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const previewIndex = vaultHandle ? await vaultStore.reloadVault(vaultHandle) : vaultIndex;
      if (previewIndex) {
        setVaultIndex(previewIndex);
      }
      const previewState = previewIndex
        ? buildGuiStateFromVaultIndex({
            index: previewIndex,
            selectedTaskId,
            prompt,
            language
          })
        : createGuiPreviewState(selectedTaskId);
      setContextPrompt(prompt);
      setMode("context");
      setNotice(copy.contextPreviewUpdated(previewState.context.keywordSources.length));
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setPreviewingContext(false);
    }
  }

  async function askRiver(): Promise<void> {
    setAsking(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const askState = vaultIndex
        ? buildGuiStateFromVaultIndex({
            index: vaultIndex,
            selectedTaskId,
            prompt,
            language
          })
        : state;
      const selectedThread = vaultIndex?.threads.find((thread) => thread.path === askState.selectedTask.path);
      const contextSources = askState.context.keywordSources.map((source) => ({
        path: source.path,
        title: source.title,
        score: source.score,
        excerpt: source.excerpt
      }));
      setContextPrompt(prompt);
      setMode("context");
      const response = await riverClient.ask({
        bridgeUrl: guiSettings.bridgeUrl,
        bridgeToken: guiSettings.bridgeToken,
        providerId: selectedBridgeProvider?.id ?? toBridgeProviderId(askState.selectedTask.provider),
        model: selectedModel || undefined,
        ...(selectedThread
          ? {
              threadMarkdown: selectedThread.content,
              prompt,
              sources: contextSources
            }
          : {
              messages: [{ role: "user", content: prompt }]
            })
      });
      if (vaultIndex) {
        const persistedMarkdown = await persistGuiRiverTurn({
          index: vaultIndex,
          threadPath: askState.selectedTask.path,
          prompt,
          response: response.text,
          providerId: response.providerId,
          model: response.model,
          sources: response.sources ?? contextSources,
          language
        });
        if (persistedMarkdown && vaultHandle) {
          await syncGuiOpenActionsIndex(updateThreadMarkdown(vaultIndex, askState.selectedTask.path, persistedMarkdown), language);
          setVaultIndex(await vaultStore.reloadVault(vaultHandle));
        } else if (persistedMarkdown) {
          const updatedIndex = updateThreadMarkdown(vaultIndex, askState.selectedTask.path, persistedMarkdown);
          await syncGuiOpenActionsIndex(updatedIndex, language);
          setVaultIndex(updatedIndex);
        }
      }
      setBridgeTurn({
        id: `bridge-${Date.now()}`,
        role: "river",
        author: "River",
        content: response.text,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      });
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setAsking(false);
    }
  }

  async function createTask(): Promise<void> {
    if (!vaultHandle || !vaultIndex) {
      setError(copy.loadVaultBeforeCreate);
      setNotice(undefined);
      return;
    }

    setCreatingTask(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const providerId = selectedBridgeProvider?.id ?? toBridgeProviderId(state.selectedTask.provider);
      const model = selectedModel || selectedBridgeProvider?.defaultModel || "gpt-4.1";
      const path = await vaultStore.createTaskThread({
        handle: vaultHandle,
        index: vaultIndex,
        title: newTaskTitle,
        providerId,
        model,
        language
      });
      const loaded = await vaultStore.reloadVault(vaultHandle);
      setVaultIndex(loaded);
      setSelectedTaskId(toGuiTaskId(path));
      setNewTaskTitle("");
      setTaskComposerOpen(false);
      setNotice(copy.taskCreated(path));
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setCreatingTask(false);
    }
  }

  function saveGuiSettings(): void {
    const normalizedBridgeUrl = normalizeBridgeUrl(bridgeUrlDraft);
    const updatedSettings = writeGuiSettings(
      { ...guiSettings, bridgeUrl: normalizedBridgeUrl, bridgeToken: bridgeTokenDraft, vaultPath: vaultPathDraft },
      settingsStorage
    );
    setGuiSettings(updatedSettings);
    setBridgeUrlDraft(normalizedBridgeUrl);
    setBridgeTokenDraft(updatedSettings.bridgeToken ?? "");
    setVaultPathDraft(updatedSettings.vaultPath ?? "");
    setSettingsOpen(false);
    setError(undefined);
    setNotice(undefined);
  }

  async function saveProviderSettings(): Promise<void> {
    setSavingProviders(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const providers = providerDrafts.map((provider) => ({
        id: provider.id.trim(),
        type: provider.type,
        name: provider.name.trim(),
        ...(provider.baseUrl?.trim() ? { baseUrl: provider.baseUrl.trim() } : {}),
        apiKey: provider.apiKey.trim(),
        defaultModel: provider.defaultModel.trim()
      }));
      const response = await riverClient.saveProviders({
        bridgeUrl: guiSettings.bridgeUrl,
        bridgeToken: guiSettings.bridgeToken,
        defaultProviderId: providerDefaultDraftId || providers[0]?.id || "",
        providers
      });
      setProviderDrafts(response.providers.map(toProviderDraft));
      setProviderDefaultDraftId(response.defaultProviderId);
      setBridgeStatus(await riverClient.getStatus(guiSettings.bridgeUrl, guiSettings.bridgeToken));
      setBridgeConnection("online");
      setSelectedBridgeProviderId(response.defaultProviderId);
      setNotice(response.persisted ? copy.providerSettingsSaved : copy.providerSettingsSavedInMemory);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setNotice(undefined);
    } finally {
      setSavingProviders(false);
    }
  }

  async function testProviderDraft(provider: ProviderDraft): Promise<void> {
    setTestingProviderId(provider.id);
    setError(undefined);
    setNotice(undefined);
    try {
      const response = await riverClient.testProvider({
        bridgeUrl: guiSettings.bridgeUrl,
        bridgeToken: guiSettings.bridgeToken,
        profile: {
          id: provider.id,
          type: provider.type,
          name: provider.name,
          ...(provider.baseUrl ? { baseUrl: provider.baseUrl } : {}),
          apiKey: provider.apiKey,
          defaultModel: provider.defaultModel
        },
        model: provider.defaultModel
      });
      setProviderTestResults((current) => ({
        ...current,
        [provider.id]: copy.providerTestSucceeded(response.latencyMs)
      }));
    } catch (reason: unknown) {
      setProviderTestResults((current) => ({
        ...current,
        [provider.id]: `${copy.providerTestFailed}: ${reason instanceof Error ? reason.message : String(reason)}`
      }));
    } finally {
      setTestingProviderId(undefined);
    }
  }

  function updateProviderDraft(index: number, patch: Partial<ProviderDraft>): void {
    setProviderDrafts((drafts) => drafts.map((provider, candidateIndex) => (candidateIndex === index ? { ...provider, ...patch } : provider)));
  }

  function addProviderDraft(): void {
    const id = nextProviderDraftId(providerDrafts);
    setProviderDrafts((drafts) => [
      ...drafts,
      {
        id,
        type: "openai-compatible",
        name: "OpenAI Compatible",
        defaultModel: "gpt-4.1",
        apiKey: "",
        hasApiKey: false
      }
    ]);
    setProviderDefaultDraftId((current) => current || id);
  }

  function removeProviderDraft(index: number): void {
    setProviderDrafts((drafts) => {
      const removed = drafts[index];
      const next = drafts.filter((_provider, candidateIndex) => candidateIndex !== index);
      if (removed?.id === providerDefaultDraftId) {
        setProviderDefaultDraftId(next[0]?.id ?? "");
      }
      return next;
    });
  }

  function selectTask(task: RiverGuiTask): void {
    setSelectedTaskId(task.id);
    setBridgeTurn(undefined);
    const provider = findBridgeProviderForTask(bridgeProviders, task);
    if (provider) {
      setSelectedBridgeProviderId(provider.id);
      setSelectedBridgeModel(task.model || provider.defaultModel);
    } else if (task.model) {
      setSelectedBridgeModel(task.model);
    }
  }

  async function selectBridgeProviderForTask(provider: NonNullable<typeof selectedBridgeProvider>): Promise<void> {
    setSelectedBridgeProviderId(provider.id);
    setSelectedBridgeModel(provider.defaultModel);
    await persistSelectedTaskProvider(provider.id, provider.defaultModel);
  }

  async function persistSelectedTaskProvider(providerId: string, model: string): Promise<void> {
    if (!vaultIndex) {
      return;
    }

    try {
      const persistedMarkdown = await persistGuiTaskProvider({
        index: vaultIndex,
        threadPath: state.selectedTask.path,
        providerId,
        model
      });
      if (!persistedMarkdown) {
        return;
      }

      const updatedIndex = updateThreadMarkdown(vaultIndex, state.selectedTask.path, persistedMarkdown);
      if (vaultHandle) {
        setVaultIndex(await vaultStore.reloadVault(vaultHandle));
      } else {
        setVaultIndex(updatedIndex);
      }
      setError(undefined);
      setNotice(copy.taskProviderUpdated(providerId, model));
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setNotice(undefined);
    }
  }

  async function sendAgentCorrection(): Promise<void> {
    if (!selectedAgentSession) {
      setError(copy.noAgentSessions);
      setNotice(undefined);
      return;
    }

    setSendingCorrection(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const response = await riverClient.sendAgentCorrection({
        bridgeUrl: guiSettings.bridgeUrl,
        bridgeToken: guiSettings.bridgeToken,
        sessionId: selectedAgentSession.id,
        message: agentCorrectionPrompt,
        mode: "inject-next-turn"
      });
      setAgentCorrectionPrompt("");
      setNotice(
        response.delivered === false && response.correction.status !== "queued"
          ? `${copy.correctionSent(selectedAgentSession.id)} ${copy.correctionDeliveryFailed}`
          : copy.correctionSent(selectedAgentSession.id)
      );
      setBridgeStatus(await riverClient.getStatus(guiSettings.bridgeUrl, guiSettings.bridgeToken));
      const snapshot = await riverClient.getAgentRuntimeSnapshot(guiSettings.bridgeUrl, selectedAgentSession.id, guiSettings.bridgeToken);
      setAgentRuntimeSnapshot(snapshot.snapshot);
      setBridgeConnection("online");
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setNotice(undefined);
    } finally {
      setSendingCorrection(false);
    }
  }

  async function launchManagedAgent(): Promise<void> {
    const worktree = (launchWorktree || guiSettings.vaultPath || vaultIndex?.vaultPath || "").trim();
    if (!worktree) {
      setError(copy.launchAgentWorktree);
      setNotice(undefined);
      return;
    }

    setLaunchingAgent(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const response = await riverClient.launchAgentSession({
        bridgeUrl: guiSettings.bridgeUrl,
        bridgeToken: guiSettings.bridgeToken,
        agentType: launchAgentType,
        command: launchCommand.trim() || defaultLaunchCommand(launchAgentType),
        args: splitArgs(launchArgs),
        repo: inferRepoName(worktree, state.selectedTask.project),
        branch: "",
        worktree,
        threadId: state.selectedTask.path,
        initialPrompt: launchInitialPrompt.trim() || undefined,
        transport: launchTransport
      });
      setSelectedAgentSessionId(response.managed.session.id);
      setNotice(copy.agentLaunched(response.managed.session.id, response.managed.transport));
      setBridgeStatus(await riverClient.getStatus(guiSettings.bridgeUrl, guiSettings.bridgeToken));
      const snapshot = await riverClient.getAgentRuntimeSnapshot(guiSettings.bridgeUrl, response.managed.session.id, guiSettings.bridgeToken);
      setAgentRuntimeSnapshot(snapshot.snapshot);
      setBridgeConnection("online");
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setNotice(undefined);
    } finally {
      setLaunchingAgent(false);
    }
  }

  async function appendGuiTimelineEvent(): Promise<void> {
    const event = buildTimelineComposerEvent({
      type: timelineComposerType,
      actor: timelineActor,
      decisionTopic,
      decisionBody,
      decisionStatus,
      actionText,
      actionOwner,
      actionStatus,
      statusFrom,
      statusTo,
      copy
    });
    if (!event) {
      setError(copy.timelineRequiredFields);
      setNotice(undefined);
      return;
    }

    setRecordingTimeline(true);
    setError(undefined);
    setNotice(undefined);
    try {
      let persistedMarkdown: string | undefined;
      if (vaultIndex) {
        persistedMarkdown = await persistGuiTimelineEvent({
          index: vaultIndex,
          threadPath: state.selectedTask.path,
          event
        });
      }

      if (persistedMarkdown) {
        const updatedIndex = updateThreadMarkdown(vaultIndex!, state.selectedTask.path, persistedMarkdown);
        await syncGuiOpenActionsIndex(updatedIndex, language);
        if (vaultHandle) {
          setVaultIndex(await vaultStore.reloadVault(vaultHandle));
        } else {
          setVaultIndex(updatedIndex);
        }
      } else {
        await riverClient.appendTimelineEvent({
          bridgeUrl: guiSettings.bridgeUrl,
          bridgeToken: guiSettings.bridgeToken,
          threadId: state.selectedTask.path,
          event
        });
        setBridgeStatus(await riverClient.getStatus(guiSettings.bridgeUrl, guiSettings.bridgeToken));
        setBridgeConnection("online");
      }

      resetTimelineComposer(timelineComposerType, {
        setDecisionTopic,
        setDecisionBody,
        setActionText,
        setActionOwner,
        setStatusFrom
      });
      setNotice(copy.timelineEventSaved(timelineComposerType));
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setNotice(undefined);
    } finally {
      setRecordingTimeline(false);
    }
  }

  async function refreshPatterns(): Promise<void> {
    setLoadingPatterns(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const [candidateResponse, approvedResponse] = await Promise.all([
        riverClient.getPatternCandidates(guiSettings.bridgeUrl, guiSettings.bridgeToken),
        riverClient.getApprovedPatterns(guiSettings.bridgeUrl, guiSettings.bridgeToken)
      ]);
      setPatternCandidates(candidateResponse.candidates);
      setBlockedPatternChannels(candidateResponse.blockedChannels);
      setApprovedPatterns(approvedResponse.patterns);
      setBridgeConnection("online");
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setNotice(undefined);
    } finally {
      setLoadingPatterns(false);
    }
  }

  async function approveCandidatePattern(candidate: BridgePatternCandidate): Promise<void> {
    const key = patternCandidateKey(candidate);
    setApprovingPatternKey(key);
    setError(undefined);
    setNotice(undefined);
    try {
      const response = await riverClient.approvePattern({
        bridgeUrl: guiSettings.bridgeUrl,
        bridgeToken: guiSettings.bridgeToken,
        title: candidate.title,
        sourceThread: candidate.sourceThread,
        evidence: candidate.evidence,
        approvedBy: patternReviewer.trim() || "reviewer"
      });
      setApprovedPatterns((patterns) => upsertApprovedPattern(patterns, response.pattern));
      setPatternCandidates((candidates) => candidates.filter((item) => patternCandidateKey(item) !== key));
      setNotice(copy.patternApproved(response.pattern.title));
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setNotice(undefined);
    } finally {
      setApprovingPatternKey(undefined);
    }
  }

  async function startManagedBridge(): Promise<void> {
    if (!riverClient.startManagedBridge) {
      setError(copy.managedBridgeUnavailable);
      setNotice(undefined);
      return;
    }

    setManagingBridge("starting");
    setError(undefined);
    setNotice(undefined);
    try {
      const nextBridgeToken = bridgeTokenDraft.trim() || undefined;
      const nextVaultPath = (vaultPathDraft || guiSettings.vaultPath || vaultIndex?.vaultPath || "").trim() || undefined;
      const status = await riverClient.startManagedBridge({
        bridgeUrl: normalizeBridgeUrl(bridgeUrlDraft || guiSettings.bridgeUrl),
        bridgeToken: nextBridgeToken,
        vaultPath: nextVaultPath
      });
      setManagedBridgeStatus(status);
      if (status.error) {
        setError(status.error);
        return;
      }
      const updatedSettings = writeGuiSettings(
        {
          ...guiSettings,
          bridgeUrl: status.bridgeUrl,
          bridgeToken: nextBridgeToken,
          vaultPath: status.vaultPath ?? nextVaultPath
        },
        settingsStorage
      );
      setGuiSettings(updatedSettings);
      setBridgeUrlDraft(updatedSettings.bridgeUrl);
      setBridgeTokenDraft(updatedSettings.bridgeToken ?? "");
      setVaultPathDraft(updatedSettings.vaultPath ?? "");
      setBridgeStatus(await riverClient.getStatus(updatedSettings.bridgeUrl, updatedSettings.bridgeToken));
      setBridgeConnection("online");
      setNotice(copy.managedBridgeStarted);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setNotice(undefined);
    } finally {
      setManagingBridge(undefined);
    }
  }

  async function stopManagedBridge(): Promise<void> {
    if (!riverClient.stopManagedBridge) {
      setError(copy.managedBridgeUnavailable);
      setNotice(undefined);
      return;
    }

    setManagingBridge("stopping");
    setError(undefined);
    setNotice(undefined);
    try {
      const status = await riverClient.stopManagedBridge();
      setManagedBridgeStatus(status);
      setBridgeConnection("offline");
      setNotice(copy.managedBridgeStopped);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setNotice(undefined);
    } finally {
      setManagingBridge(undefined);
    }
  }

  return (
    <main className="river-shell">
      <header className="river-topbar">
        <div className="river-brand">
          <div className="river-mark">R</div>
          <div>
            <p className="eyebrow">{copy.localFirstWorkspace}</p>
            <h1>River</h1>
          </div>
        </div>
        <div className="vault-chip" title={state.vaultPath}>
          <FolderOpen size={16} />
          <span>{state.vaultPath}</span>
          {!vaultIndex ? <em>{copy.vaultPreview}</em> : null}
        </div>
        <div className="top-actions">
          <div className={`bridge-pill ${bridgeConnection}`}>{bridgeStatusLabel(bridgeConnection, copy)}</div>
          <div className="language-toggle" aria-label={copy.language}>
            <button className={language === "en" ? "active" : ""} type="button" onClick={() => setLanguage("en")}>
              {copy.english}
            </button>
            <button className={language === "zh-CN" ? "active" : ""} type="button" onClick={() => setLanguage("zh-CN")}>
              {copy.chinese}
            </button>
          </div>
          <button className="toolbar-button" type="button" disabled={!canLoadVault || loading} onClick={() => void loadVault()}>
            <FolderOpen size={16} />
            {loading ? copy.loadingVault : copy.loadVault}
          </button>
          <button className="icon-button" type="button" title={copy.refresh} disabled={loading} onClick={() => void refreshVault()}>
            <RefreshCw size={17} />
          </button>
          <button
            className="icon-button"
            type="button"
            title={copy.settings}
            onClick={() => {
              setBridgeUrlDraft(guiSettings.bridgeUrl);
              setBridgeTokenDraft(guiSettings.bridgeToken ?? "");
              setVaultPathDraft(guiSettings.vaultPath ?? vaultIndex?.vaultPath ?? "");
              setSettingsOpen((open) => !open);
            }}
          >
            <Settings size={17} />
          </button>
        </div>
      </header>

      <div className="river-banners">
        {error || notice || !canLoadVault ? (
          <div className={`status-line ${notice && !error && canLoadVault ? "success" : ""}`}>{error ?? notice ?? copy.vaultPickerUnsupported}</div>
        ) : null}

        {settingsOpen ? (
          <section className="settings-panel">
            <div className="settings-left">
              <form
                className="settings-basic"
                onSubmit={(event) => {
                  event.preventDefault();
                  saveGuiSettings();
                }}
              >
                <label>
                  <span>{copy.bridgeUrl}</span>
                  <input value={bridgeUrlDraft} onChange={(event) => setBridgeUrlDraft(event.target.value)} />
                </label>
                <label>
                  <span>{copy.bridgeToken}</span>
                  <input value={bridgeTokenDraft} onChange={(event) => setBridgeTokenDraft(event.target.value)} />
                </label>
                <label>
                  <span>{copy.vaultPathSetting}</span>
                  <input value={vaultPathDraft} onChange={(event) => setVaultPathDraft(event.target.value)} />
                </label>
                <div className="compact-actions">
                  <button className="secondary-button compact" type="button" onClick={() => setSettingsOpen(false)}>
                    {copy.cancel}
                  </button>
                  <button className="primary-button compact" type="submit">
                    {copy.saveSettings}
                  </button>
                </div>
              </form>

              <div className="managed-bridge-panel">
                <div>
                  <p className="eyebrow">{riverClient.getManagedBridgeStatus ? copy.managedBridgeAvailable : copy.managedBridgeUnavailable}</p>
                  <h3>{copy.managedBridge}</h3>
                  <span className={`bridge-runtime ${managedBridgeStatus?.running ? "running" : ""}`}>
                    {managedBridgeStatus?.running ? copy.bridgeOnline : copy.bridgeOffline}
                    {managedBridgeStatus?.bridgeUrl ? ` · ${managedBridgeStatus.bridgeUrl}` : ""}
                  </span>
                  {managedBridgeStatus?.error ? <p className="settings-error">{managedBridgeStatus.error}</p> : null}
                </div>
                {riverClient.getManagedBridgeStatus ? (
                  <div className="managed-bridge-actions">
                    <button className="secondary-button compact" type="button" disabled={managingBridge === "starting"} onClick={() => void startManagedBridge()}>
                      {managingBridge === "starting" ? copy.startingBridge : copy.startBridge}
                    </button>
                    <button
                      className="secondary-button compact"
                      type="button"
                      disabled={!managedBridgeStatus?.running || managingBridge === "stopping"}
                      onClick={() => void stopManagedBridge()}
                    >
                      {managingBridge === "stopping" ? copy.stoppingBridge : copy.stopBridge}
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="provider-settings">
              <div className="settings-heading">
                <div>
                  <p className="eyebrow">{copy.providerSettingsStorage(providerSettingsWritable)}</p>
                  <h3>{copy.providerProfiles}</h3>
                </div>
                <button className="secondary-button compact" type="button" onClick={addProviderDraft}>
                  <Plus size={15} />
                  {copy.addProvider}
                </button>
              </div>
              {loadingProviderSettings ? <p className="empty-state">{copy.loadingProviders}</p> : null}
              <div className="provider-editor-list">
                {providerDrafts.map((provider, index) => (
                  <div className="provider-editor" key={`${provider.id}-${index}`}>
                    <div className="provider-editor-grid">
                      <label>
                        <span>{copy.providerId}</span>
                        <input value={provider.id} onChange={(event) => updateProviderDraft(index, { id: event.target.value })} />
                      </label>
                      <label>
                        <span>{copy.providerName}</span>
                        <input value={provider.name} onChange={(event) => updateProviderDraft(index, { name: event.target.value })} />
                      </label>
                      <label>
                        <span>{copy.providerType}</span>
                        <select value={provider.type} onChange={(event) => updateProviderDraft(index, { type: event.target.value as ProviderType })}>
                          <option value="openai-compatible">OpenAI-compatible</option>
                          <option value="anthropic">Anthropic</option>
                          <option value="gemini">Gemini</option>
                        </select>
                      </label>
                      <label>
                        <span>{copy.defaultModel}</span>
                        <input value={provider.defaultModel} onChange={(event) => updateProviderDraft(index, { defaultModel: event.target.value })} />
                      </label>
                      <label>
                        <span>{copy.baseUrl}</span>
                        <input value={provider.baseUrl ?? ""} onChange={(event) => updateProviderDraft(index, { baseUrl: event.target.value })} />
                      </label>
                      <label>
                        <span>{copy.apiKey}</span>
                        <input
                          value={provider.apiKey}
                          placeholder={provider.apiKeyPreview ?? copy.apiKeyPlaceholder}
                          type="password"
                          onChange={(event) => updateProviderDraft(index, { apiKey: event.target.value })}
                        />
                      </label>
                    </div>
                    <div className="provider-editor-actions">
                      <label className="default-provider-toggle">
                        <input
                          checked={providerDefaultDraftId === provider.id}
                          name="default-provider"
                          type="radio"
                          onChange={() => setProviderDefaultDraftId(provider.id)}
                        />
                        <span>{copy.defaultProvider}</span>
                      </label>
                      <button
                        className="secondary-button compact"
                        type="button"
                        disabled={testingProviderId === provider.id || !provider.apiKey.trim()}
                        onClick={() => void testProviderDraft(provider)}
                      >
                        {testingProviderId === provider.id ? copy.testingProvider : copy.testProvider}
                      </button>
                      <button className="icon-button compact-icon" type="button" title={copy.removeProvider} onClick={() => removeProviderDraft(index)}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                    {providerTestResults[provider.id] ? <p className="provider-test-result">{providerTestResults[provider.id]}</p> : null}
                  </div>
                ))}
              </div>
              <div className="compact-actions">
                <button className="primary-button compact" type="button" disabled={savingProviders || providerDrafts.length === 0} onClick={() => void saveProviderSettings()}>
                  {savingProviders ? copy.savingProviders : copy.saveProviders}
                </button>
              </div>
            </div>
          </section>
        ) : null}
      </div>

      <section className="river-workbench" aria-label="River workspace preview">
        <aside className="task-pane">
          <div className="pane-header">
            <div>
              <p className="eyebrow">{copy.threads}</p>
              <h2>{copy.tasks}</h2>
            </div>
            <button
              className="icon-button filled"
              type="button"
              title={copy.newTask}
              onClick={() => {
                if (!vaultHandle || !vaultIndex) {
                  setError(copy.loadVaultBeforeCreate);
                  setNotice(undefined);
                  return;
                }
                setTaskComposerOpen((open) => !open);
              }}
            >
              <Plus size={17} />
            </button>
          </div>
          {taskComposerOpen ? (
            <form
              className="task-create"
              onSubmit={(event) => {
                event.preventDefault();
                void createTask();
              }}
            >
              <label htmlFor="river-new-task">{copy.taskTitle}</label>
              <input id="river-new-task" value={newTaskTitle} onChange={(event) => setNewTaskTitle(event.target.value)} />
              <div className="compact-actions">
                <button
                  className="secondary-button compact"
                  type="button"
                  onClick={() => {
                    setTaskComposerOpen(false);
                    setNewTaskTitle("");
                  }}
                >
                  {copy.cancel}
                </button>
                <button className="primary-button compact" type="submit" disabled={creatingTask || newTaskTitle.trim().length === 0}>
                  {creatingTask ? copy.creatingTask : copy.createTask}
                </button>
              </div>
            </form>
          ) : null}
          <div className="task-list">
            {state.tasks.length === 0 ? <p className="empty-state">{copy.noTasks}</p> : null}
            {channelTaskGroups.map((group) => (
              <div className="channel-group" key={group.channelId}>
                <div className="channel-heading">
                  <span>#{group.channelName}</span>
                  <small>{group.visibility} · {group.tasks.length}</small>
                </div>
                {group.tasks.map((task) => (
                  <button
                    className={`task-row ${task.id === state.selectedTask.id ? "selected" : ""}`}
                    key={task.id}
                    type="button"
                    onClick={() => selectTask(task)}
                  >
                    <span className={`status-dot ${task.status}`} />
                    <span className="task-main">
                      <strong>{task.title}</strong>
                      <span>{task.path}</span>
                    </span>
                    <span className="task-meta">
                      <span>{task.provider}</span>
                      <span>{copy.openCount(task.openActionCount)}</span>
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </aside>

        <section className="thread-pane">
          <div className="thread-hero">
            <div>
              <p className="eyebrow">{state.selectedTask.path}</p>
              <h2>{state.selectedTask.title}</h2>
              <p>{state.selectedTask.summary}</p>
            </div>
            <div className="provider-stack" aria-label={copy.providerOptions}>
              {bridgeProviders.length > 0
                ? bridgeProviders.map((provider) => (
                    <button
                      className={provider.id === selectedBridgeProvider?.id ? "provider active" : "provider"}
                      key={provider.id}
                      type="button"
                      onClick={() => void selectBridgeProviderForTask(provider)}
                    >
                      <span>{provider.name}</span>
                      <small>{provider.defaultModel}</small>
                    </button>
                  ))
                : state.providers.map((provider) => (
                    <button className={provider.name === state.selectedTask.provider ? "provider active" : "provider"} key={provider.id} type="button">
                      <span>{provider.name}</span>
                      <small>{provider.fit}</small>
                    </button>
                  ))}
              {bridgeProviders.length > 0 ? (
                <label className="model-field">
                  <span>{copy.model}</span>
                  <input
                    value={selectedModel}
                    onBlur={() => {
                      const providerId = selectedBridgeProvider?.id ?? toBridgeProviderId(state.selectedTask.provider);
                      void persistSelectedTaskProvider(providerId, selectedModel || selectedBridgeProvider?.defaultModel || "gpt-4.1");
                    }}
                    onChange={(event) => setSelectedBridgeModel(event.target.value)}
                  />
                </label>
              ) : null}
            </div>
          </div>

          <div className="turn-list">
            {displayedTurns.map((turn) => (
              <article className={`turn ${turn.role}`} key={turn.id}>
                <div className="turn-meta">
                  <span>{turn.badge ? `${turn.badge} · ${turn.author}` : turn.author}</span>
                  <time>{turn.timestamp}</time>
                </div>
                <p>{turn.content}</p>
                {turn.sourcePaths ? (
                  <div className="source-strip">
                    {turn.sourcePaths.map((path) => (
                      <span key={path}>{path}</span>
                    ))}
                  </div>
                ) : null}
              </article>
            ))}
          </div>

          <form className="prompt-box" onSubmit={(event) => event.preventDefault()}>
            <label htmlFor="river-prompt">{copy.prompt}</label>
            <textarea id="river-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} />
            <div className="prompt-actions">
              <button className="secondary-button" type="button" disabled={previewingContext} onClick={() => void previewContext()}>
                <Search size={16} />
                {previewingContext ? copy.previewingContext : copy.previewContext}
              </button>
              <button className="primary-button" type="button" disabled={asking || prompt.trim().length === 0} onClick={() => void askRiver()}>
                <Send size={16} />
                {asking ? copy.askingRiver : copy.askRiver}
              </button>
            </div>
          </form>
        </section>

        <aside className="side-pane">
          <div className="segmented" role="tablist" aria-label="Side panel">
            <button className={mode === "context" ? "active" : ""} type="button" onClick={() => setMode("context")}>
              {copy.context}
            </button>
            <button className={mode === "actions" ? "active" : ""} type="button" onClick={() => setMode("actions")}>
              {copy.actions}
            </button>
            <button className={mode === "record" ? "active" : ""} type="button" onClick={() => setMode("record")}>
              {copy.record}
            </button>
            <button className={mode === "patterns" ? "active" : ""} type="button" onClick={() => setMode("patterns")}>
              {copy.patterns}
            </button>
          </div>

          <div className="side-stack">
            {mode === "context" ? (
              <>
                <Panel title={copy.keywordSources} empty={state.context.keywordSources.length === 0 ? copy.noContext : undefined}>
                  {state.context.keywordSources.map((source) => (
                    <div className="source-row" key={source.path}>
                      <div>
                        <strong>{source.title}</strong>
                        <span>{source.path}</span>
                      </div>
                      <small>{source.score}</small>
                      <p>{source.excerpt}</p>
                    </div>
                  ))}
                </Panel>
                <Panel title={copy.memory} empty={state.context.memoryFacts.length === 0 ? copy.noContext : undefined}>
                  {state.context.memoryFacts.map((fact) => (
                    <p className="fact" key={fact}>
                      {fact}
                    </p>
                  ))}
                </Panel>
                <Panel title={copy.decisions} empty={state.context.decisions.length === 0 ? copy.noContext : undefined}>
                  {state.context.decisions.map((decision) => (
                    <div className="decision-row" key={decision.topic}>
                      <strong>{decision.topic}</strong>
                      <p>{decision.decision}</p>
                      <span>{decision.status}</span>
                    </div>
                  ))}
                </Panel>
              </>
            ) : mode === "actions" ? (
              <Panel title={copy.openActions} empty={state.openActions.length === 0 ? copy.noActions : undefined}>
                {state.openActions.map((action) => (
                  <div className="action-row" key={action.id}>
                    {actionIcon(action.status)}
                    <div>
                      <strong>{action.text}</strong>
                      <span>
                        {action.owner} · {action.sourceThread}
                      </span>
                    </div>
                  </div>
                ))}
              </Panel>
            ) : mode === "record" ? (
              <Panel title={copy.recordTimelineEvent}>
                <form
                  className="timeline-composer"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void appendGuiTimelineEvent();
                  }}
                >
                  <label>
                    <span>{copy.eventType}</span>
                    <select value={timelineComposerType} onChange={(event) => setTimelineComposerType(event.target.value as TimelineComposerType)}>
                      <option value="decision">{copy.eventDecision}</option>
                      <option value="action">{copy.eventAction}</option>
                      <option value="status-change">{copy.eventStatusChange}</option>
                    </select>
                  </label>
                  <label>
                    <span>{copy.actor}</span>
                    <input value={timelineActor} onChange={(event) => setTimelineActor(event.target.value)} />
                  </label>

                  {timelineComposerType === "decision" ? (
                    <>
                      <label>
                        <span>{copy.decisionTopic}</span>
                        <input value={decisionTopic} onChange={(event) => setDecisionTopic(event.target.value)} />
                      </label>
                      <label>
                        <span>{copy.decisionStatus}</span>
                        <select value={decisionStatus} onChange={(event) => setDecisionStatus(event.target.value as typeof decisionStatus)}>
                          <option value="accepted">accepted</option>
                          <option value="proposed">proposed</option>
                          <option value="rejected">rejected</option>
                          <option value="superseded">superseded</option>
                        </select>
                      </label>
                      <label>
                        <span>{copy.decisionBody}</span>
                        <textarea value={decisionBody} onChange={(event) => setDecisionBody(event.target.value)} />
                      </label>
                    </>
                  ) : null}

                  {timelineComposerType === "action" ? (
                    <>
                      <label>
                        <span>{copy.actionText}</span>
                        <textarea value={actionText} onChange={(event) => setActionText(event.target.value)} />
                      </label>
                      <label>
                        <span>{copy.actionOwner}</span>
                        <input value={actionOwner} onChange={(event) => setActionOwner(event.target.value)} />
                      </label>
                      <label>
                        <span>{copy.actionStatus}</span>
                        <select value={actionStatus} onChange={(event) => setActionStatus(event.target.value as typeof actionStatus)}>
                          <option value="open">open</option>
                          <option value="blocked">blocked</option>
                          <option value="done">done</option>
                        </select>
                      </label>
                    </>
                  ) : null}

                  {timelineComposerType === "status-change" ? (
                    <>
                      <label>
                        <span>{copy.statusFrom}</span>
                        <input value={statusFrom} onChange={(event) => setStatusFrom(event.target.value)} />
                      </label>
                      <label>
                        <span>{copy.statusTo}</span>
                        <input value={statusTo} onChange={(event) => setStatusTo(event.target.value)} />
                      </label>
                    </>
                  ) : null}

                  <button className="primary-button compact" type="submit" disabled={recordingTimeline}>
                    <ClipboardList size={15} />
                    {recordingTimeline ? copy.recordingTimelineEvent : copy.saveTimelineEvent}
                  </button>
                </form>
              </Panel>
            ) : (
              <>
                <Panel title={copy.patternCandidates}>
                  <div className="pattern-toolbar">
                    <label>
                      <span>{copy.approvedBy}</span>
                      <input value={patternReviewer} onChange={(event) => setPatternReviewer(event.target.value)} />
                    </label>
                    <button className="secondary-button compact" type="button" disabled={loadingPatterns} onClick={() => void refreshPatterns()}>
                      <RefreshCw size={15} />
                      {loadingPatterns ? copy.loadingPatterns : copy.refreshPatterns}
                    </button>
                  </div>
                  {blockedPatternChannels.length > 0 ? (
                    <p className="pattern-blocked">
                      {copy.blockedPatternChannels}: {blockedPatternChannels.join(", ")}
                    </p>
                  ) : null}
                  {loadingPatterns ? <p className="empty-state">{copy.loadingPatterns}</p> : null}
                  {!loadingPatterns && patternCandidates.length === 0 ? <p className="empty-state">{copy.noPatternCandidates}</p> : null}
                  {patternCandidates.map((candidate) => {
                    const key = patternCandidateKey(candidate);
                    return (
                      <div className="pattern-row candidate" key={key}>
                        <div className="pattern-row-heading">
                          <strong>{candidate.title}</strong>
                          <span>{candidate.status}</span>
                        </div>
                        <small>
                          {copy.patternSource}: {candidate.sourceThread}
                        </small>
                        <p>{candidate.evidence}</p>
                        <button
                          className="primary-button compact"
                          type="button"
                          disabled={approvingPatternKey === key}
                          onClick={() => void approveCandidatePattern(candidate)}
                        >
                          <CheckCircle2 size={15} />
                          {approvingPatternKey === key ? copy.approvingPattern : copy.approvePattern}
                        </button>
                      </div>
                    );
                  })}
                </Panel>
                <Panel title={copy.approvedPatterns} empty={!loadingPatterns && approvedPatterns.length === 0 ? copy.noApprovedPatterns : undefined}>
                  {approvedPatterns.map((pattern) => (
                    <div className="pattern-row approved" key={pattern.path ?? pattern.id}>
                      <div className="pattern-row-heading">
                        <strong>{pattern.title}</strong>
                        <span>{pattern.id}</span>
                      </div>
                      <small>
                        {copy.patternSource}: {pattern.sourceThread}
                      </small>
                      <small>
                        {copy.approvedBy}: {pattern.approvedBy} · {copy.approvedAt}: {formatPatternDate(pattern.approvedAt)}
                      </small>
                      {pattern.path ? <code>{pattern.path}</code> : null}
                      <p>{pattern.evidence}</p>
                    </div>
                  ))}
                </Panel>
              </>
            )}
            <Panel title={copy.agentSessions} empty={agentSessions.length === 0 ? copy.noAgentSessions : undefined}>
              <form
                className="agent-launch"
                onSubmit={(event) => {
                  event.preventDefault();
                  void launchManagedAgent();
                }}
              >
                <label>
                  <span>{copy.launchAgentType}</span>
                  <select
                    value={launchAgentType}
                    onChange={(event) => {
                      const nextType = event.target.value as typeof launchAgentType;
                      setLaunchAgentType(nextType);
                      setLaunchCommand(defaultLaunchCommand(nextType));
                      setLaunchTransport(defaultLaunchTransport(nextType));
                    }}
                  >
                    <option value="codex">Codex</option>
                    <option value="claude-code">Claude Code</option>
                    <option value="generic-cli">Generic CLI</option>
                  </select>
                </label>
                <label>
                  <span>{copy.agentCommand}</span>
                  <input value={launchCommand} onChange={(event) => setLaunchCommand(event.target.value)} />
                </label>
                <label>
                  <span>{copy.launchAgentWorktree}</span>
                  <input
                    value={launchWorktree}
                    placeholder={guiSettings.vaultPath ?? vaultIndex?.vaultPath ?? ""}
                    onChange={(event) => setLaunchWorktree(event.target.value)}
                  />
                </label>
                <label>
                  <span>{copy.launchAgentArgs}</span>
                  <input value={launchArgs} onChange={(event) => setLaunchArgs(event.target.value)} />
                </label>
                <label>
                  <span>{copy.launchAgentTransport}</span>
                  <select value={launchTransport} onChange={(event) => setLaunchTransport(event.target.value as typeof launchTransport)}>
                    <option value="auto">Auto</option>
                    <option value="pty">PTY</option>
                    <option value="stdio">stdio</option>
                  </select>
                </label>
                <textarea
                  aria-label={copy.launchAgentInitialPrompt}
                  placeholder={copy.launchAgentInitialPrompt}
                  value={launchInitialPrompt}
                  onChange={(event) => setLaunchInitialPrompt(event.target.value)}
                />
                <button className="secondary-button compact" type="submit" disabled={launchingAgent}>
                  {launchingAgent ? copy.launchingAgent : copy.launchAgent}
                </button>
              </form>
              {agentSessions.map((session) => (
                <button
                  className={`session-row session-button ${session.id === selectedAgentSession?.id ? "selected" : ""}`}
                  key={session.id}
                  type="button"
                  onClick={() => setSelectedAgentSessionId(session.id)}
                >
                  {agentIcon(session.status)}
                  <div>
                    <strong>{session.agent}</strong>
                    <span>{session.repo}</span>
                    <small>
                      <GitBranch size={13} />
                      {session.branch}
                    </small>
                    {session.reviewerHint ? <small>{session.reviewerHint}</small> : null}
                  </div>
                  <em>{session.tests}</em>
                </button>
              ))}
              {selectedAgentSession ? (
                <AgentRuntimePanel
                  copy={copy}
                  selectedAgentSession={selectedAgentSession}
                  snapshot={agentRuntimeSnapshot}
                  error={agentRuntimeError}
                />
              ) : null}
              {agentSessions.length > 0 ? (
                <form
                  className="agent-correction"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void sendAgentCorrection();
                  }}
                >
                  <textarea
                    aria-label={copy.agentCorrection}
                    placeholder={copy.correctionPlaceholder}
                    value={agentCorrectionPrompt}
                    onChange={(event) => setAgentCorrectionPrompt(event.target.value)}
                  />
                  <button className="secondary-button compact" type="submit" disabled={sendingCorrection || agentCorrectionPrompt.trim().length === 0}>
                    {sendingCorrection ? copy.askingRiver : copy.agentCorrection}
                  </button>
                </form>
              ) : null}
            </Panel>
          </div>
        </aside>
      </section>
    </main>
  );
}

function mergeAgentSessions(
  vaultSessions: RiverGuiAgentSession[],
  bridgeSessions: NonNullable<BridgeStatus["agentSessions"]>
): RiverGuiAgentSession[] {
  const byId = new Map<string, RiverGuiAgentSession>();
  for (const session of vaultSessions) {
    byId.set(session.id, session);
  }
  for (const session of bridgeSessions) {
    byId.set(session.id, {
      id: session.id,
      agent: bridgeAgentLabel(session.agent.label),
      status: bridgeAgentStatus(session.status),
      repo: session.repo || "unknown repo",
      branch: session.branch || "unknown branch",
      lastEvent: session.status,
      changedFiles: session.changedFiles?.length ?? 0,
      tests: bridgeTestResult(session.testResult),
      reviewerHint: bridgeAgentTransportLabel(session.transport, session.injectionSupported)
    });
  }

  return [...byId.values()];
}

function groupTasksByChannel(
  tasks: RiverGuiTask[],
  channels: Array<{ id: string; name: string; visibility: string }>
): Array<{ channelId: string; channelName: string; visibility: string; tasks: RiverGuiTask[] }> {
  const groups = new Map<string, RiverGuiTask[]>();
  for (const task of tasks) {
    groups.set(task.project, [...(groups.get(task.project) ?? []), task]);
  }
  const channelById = new Map(channels.map((channel) => [channel.id, channel]));

  return [...groups.entries()]
    .map(([channelId, groupedTasks]) => ({
      channelId,
      channelName: channelById.get(channelId)?.name ?? channelId,
      visibility: channelById.get(channelId)?.visibility ?? "public-internal",
      tasks: groupedTasks
    }))
    .sort((a, b) => a.channelName.localeCompare(b.channelName));
}

function bridgeAgentLabel(label: string): RiverGuiAgentSession["agent"] {
  const normalized = label.toLowerCase();
  if (normalized.includes("claude")) {
    return "Claude Code";
  }
  if (normalized.includes("codex")) {
    return "Codex";
  }
  return "River";
}

function bridgeAgentStatus(status: string): RiverGuiAgentSession["status"] {
  if (status === "running") {
    return "running";
  }
  if (status === "waiting-review" || status === "paused" || status === "queued") {
    return "waiting";
  }
  return "idle";
}

function bridgeTestResult(result: string | undefined): RiverGuiAgentSession["tests"] {
  if (result === "passed" || result === "failed") {
    return result;
  }
  return "not run";
}

function bridgeAgentTransportLabel(transport: string | undefined, injectionSupported: boolean | undefined): string {
  if (!transport) {
    return "";
  }

  return injectionSupported === false ? `${transport} · injection offline` : `${transport} · injectable`;
}

function Panel({ title, empty, children }: { title: string; empty?: string; children: React.ReactNode }): React.ReactElement {
  return (
    <section className="panel-block">
      <h3>{title}</h3>
      {empty ? <p className="empty-state">{empty}</p> : children}
    </section>
  );
}

function AgentRuntimePanel({
  copy,
  selectedAgentSession,
  snapshot,
  error
}: {
  copy: ReturnType<typeof getGuiCopy>;
  selectedAgentSession: RiverGuiAgentSession;
  snapshot?: BridgeAgentRuntimeSnapshot;
  error?: string;
}): React.ReactElement {
  const output = snapshot?.output ?? [];
  const changedFiles = snapshot?.changedFiles ?? [];
  const gitDiff = snapshot?.gitDiff?.trim() ?? "";
  const terminalRequired = output.some((event) => event.text.toLowerCase().includes("stdin is not a terminal"));

  return (
    <section className="agent-runtime-panel">
      <div className="runtime-header">
        <div>
          <p className="eyebrow">{copy.agentRuntime}</p>
          <strong>{selectedAgentSession.id}</strong>
        </div>
        <span className={`runtime-state ${snapshot?.managed ? "live" : "offline"}`}>
          {snapshot?.session.status ?? selectedAgentSession.lastEvent}
        </span>
      </div>

      {error ? <p className="runtime-error">{copy.runtimeSnapshotUnavailable}: {error}</p> : null}
      {terminalRequired ? <p className="runtime-warning">{copy.terminalRequiredHint}</p> : null}

      <div className="runtime-grid">
        <RuntimeMetric label="PID" value={snapshot?.session.pid ? String(snapshot.session.pid) : "-"} />
        <RuntimeMetric label="Transport" value={snapshot?.session.transport ?? "-"} />
        <RuntimeMetric label={copy.testResult} value={snapshot?.testResult ?? selectedAgentSession.tests} />
      </div>

      <div className="runtime-section">
        <h4>
          <TerminalSquare size={15} />
          {copy.agentOutput}
        </h4>
        <div className="agent-output-log">
          {output.length > 0 ? (
            output.map((event, index) => (
              <pre className={`output-line ${event.stream}`} key={`${event.timestamp}-${index}`}>
                <span>{event.stream}</span>
                {event.text}
              </pre>
            ))
          ) : (
            <p className="empty-state">{copy.noAgentOutput}</p>
          )}
        </div>
      </div>

      <div className="runtime-section">
        <h4>{copy.changedFiles}</h4>
        <div className="changed-file-list">
          {changedFiles.length > 0 ? changedFiles.map((file) => <code key={file}>{file}</code>) : <p className="empty-state">{copy.noChangedFiles}</p>}
        </div>
      </div>

      <div className="runtime-section">
        <h4>{copy.gitDiff}</h4>
        {gitDiff ? <pre className="git-diff-box">{gitDiff}</pre> : <p className="empty-state">{copy.noGitDiff}</p>}
      </div>

      <div className="runtime-section">
        <h4>{copy.testResult}</h4>
        <p className="test-summary">{snapshot?.testSummary ?? selectedAgentSession.tests}</p>
      </div>
    </section>
  );
}

function RuntimeMetric({ label, value }: { label: string; value: string }): React.ReactElement {
  return (
    <div className="runtime-metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function toProviderDraft(provider: BridgeProviderSettingsSummary): ProviderDraft {
  return {
    ...provider,
    apiKey: ""
  };
}

function nextProviderDraftId(providers: ProviderDraft[]): string {
  const base = "provider";
  let index = providers.length + 1;
  let candidate = `${base}-${index}`;
  const ids = new Set(providers.map((provider) => provider.id));
  while (ids.has(candidate)) {
    index += 1;
    candidate = `${base}-${index}`;
  }
  return candidate;
}

function buildTimelineComposerEvent(input: {
  type: TimelineComposerType;
  actor: string;
  decisionTopic: string;
  decisionBody: string;
  decisionStatus: Extract<RiverThreadTimelineEvent, { type: "decision" }>["status"];
  actionText: string;
  actionOwner: string;
  actionStatus: Extract<RiverThreadTimelineEvent, { type: "action" }>["status"];
  statusFrom: string;
  statusTo: string;
  copy: ReturnType<typeof getGuiCopy>;
}): RiverThreadTimelineEvent | undefined {
  const timestamp = new Date().toISOString();
  const actor = input.actor.trim() || "reviewer";

  if (input.type === "decision") {
    const topic = input.decisionTopic.trim();
    const decision = input.decisionBody.trim();
    if (!topic || !decision) {
      return undefined;
    }
    return {
      id: createTimelineEventId("decision", timestamp),
      type: "decision",
      timestamp,
      actor,
      summary: input.copy.eventDecision,
      topic,
      decision,
      status: input.decisionStatus
    };
  }

  if (input.type === "action") {
    const text = input.actionText.trim();
    if (!text) {
      return undefined;
    }
    const owner = input.actionOwner.trim();
    return {
      id: createTimelineEventId("action", timestamp),
      type: "action",
      timestamp,
      actor,
      summary: input.copy.eventAction,
      text,
      status: input.actionStatus,
      ...(owner ? { owner } : {})
    };
  }

  const to = input.statusTo.trim();
  if (!to) {
    return undefined;
  }
  const from = input.statusFrom.trim();
  return {
    id: createTimelineEventId("status-change", timestamp),
    type: "status-change",
    timestamp,
    actor,
    summary: input.copy.eventStatusChange,
    to,
    ...(from ? { from } : {})
  };
}

function resetTimelineComposer(
  type: TimelineComposerType,
  setters: {
    setDecisionTopic(value: string): void;
    setDecisionBody(value: string): void;
    setActionText(value: string): void;
    setActionOwner(value: string): void;
    setStatusFrom(value: string): void;
  }
): void {
  if (type === "decision") {
    setters.setDecisionTopic("");
    setters.setDecisionBody("");
  } else if (type === "action") {
    setters.setActionText("");
    setters.setActionOwner("");
  } else {
    setters.setStatusFrom("");
  }
}

function patternCandidateKey(candidate: BridgePatternCandidate): string {
  return `${candidate.sourceThread}::${candidate.title}`;
}

function upsertApprovedPattern(patterns: BridgeApprovedPattern[], pattern: BridgeApprovedPattern): BridgeApprovedPattern[] {
  const next = patterns.filter((item) => item.id !== pattern.id && item.path !== pattern.path);
  return [pattern, ...next].sort((a, b) => a.title.localeCompare(b.title));
}

function formatPatternDate(value: string): string {
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) {
    return value;
  }
  return new Date(timestamp).toLocaleString([], {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function actionIcon(status: RiverGuiActionStatus): React.ReactElement {
  if (status === "blocked") {
    return <ShieldAlert className="action-icon blocked" size={18} />;
  }

  if (status === "done") {
    return <CheckCircle2 className="action-icon done" size={18} />;
  }

  return <CircleDashed className="action-icon open" size={18} />;
}

function agentIcon(status: RiverGuiAgentStatus): React.ReactElement {
  return <Bot className={`agent-icon ${status}`} size={18} />;
}

export function taskStatusLabel(status: RiverGuiTaskStatus): string {
  return status;
}

function toBridgeProviderId(providerName: string): string {
  const normalized = providerName.toLowerCase();
  if (normalized.includes("anthropic")) {
    return "anthropic";
  }
  if (normalized.includes("gemini")) {
    return "gemini";
  }
  return "openai";
}

function findBridgeProviderForTask(providers: BridgeStatus["providers"], task: RiverGuiTask): BridgeStatus["providers"][number] | undefined {
  const providerId = toBridgeProviderId(task.provider);
  return providers.find((provider) => provider.id === providerId) ?? providers.find((provider) => provider.name.toLowerCase() === task.provider.toLowerCase());
}

function updateThreadMarkdown(index: RiverGuiVaultIndex, threadPath: string, markdown: string): RiverGuiVaultIndex {
  return {
    ...index,
    threads: index.threads.map((thread) => (thread.path === threadPath ? { ...thread, content: markdown } : thread)),
    notes: index.notes.map((note) => (note.path === threadPath ? { ...note, content: markdown } : note))
  };
}

function bridgeStatusLabel(status: BridgeConnectionState, copy: ReturnType<typeof getGuiCopy>): string {
  if (status === "online") {
    return copy.bridgeOnline;
  }
  if (status === "offline") {
    return copy.bridgeOffline;
  }
  return copy.bridgeChecking;
}

function defaultLaunchCommand(type: "codex" | "claude-code" | "generic-cli"): string {
  if (type === "claude-code") {
    return "claude";
  }
  if (type === "generic-cli") {
    return processPlatformShellName();
  }
  return "codex";
}

function defaultLaunchTransport(type: "codex" | "claude-code" | "generic-cli"): "auto" | "pty" | "stdio" {
  return type === "generic-cli" ? "auto" : "pty";
}

function processPlatformShellName(): string {
  return navigator.userAgent.includes("Windows") ? "cmd" : "sh";
}

function splitArgs(args: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let quote: '"' | "'" | undefined;
  let escaping = false;

  for (const char of args) {
    if (escaping) {
      current += char;
      escaping = false;
      continue;
    }

    if (char === "\\") {
      escaping = true;
      continue;
    }

    if (quote) {
      if (char === quote) {
        quote = undefined;
      } else {
        current += char;
      }
      continue;
    }

    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }

    if (/\s/.test(char)) {
      if (current) {
        tokens.push(current);
        current = "";
      }
      continue;
    }

    current += char;
  }

  if (escaping) {
    current += "\\";
  }
  if (current) {
    tokens.push(current);
  }

  return tokens;
}

function inferRepoName(worktree: string, fallback: string): string {
  const normalized = worktree.replace(/\\/g, "/").replace(/\/+$/, "");
  return normalized.split("/").pop() || fallback || "local-river-agent";
}
