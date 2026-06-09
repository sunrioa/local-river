import { extractOpenActions } from "../../../src/markdown/taskThreadMarkdown";
import { parseAgentSessionMarkdownNotes } from "../../../src/core/agentSessions";
import { parseChannelMarkdownNotes } from "../../../src/core/channels";
import { parseTimelineEvents } from "../../../src/core/timeline";
import type { RiverAgentSession } from "../../../src/core/schema/agentSession";
import type { RiverChannel } from "../../../src/core/schema/channel";
import type { RiverThreadTimelineEvent } from "../../../src/core/schema/timeline";
import { buildContextPreview } from "../../../src/core/knowledge/contextPreview";
import { findProjectContextFiles } from "../../../src/core/knowledge/contextFiles";
import { parseDecisionRecords } from "../../../src/core/knowledge/decisionParser";
import { parseMemoryDocument } from "../../../src/core/knowledge/memory";
import { parseSkillDocuments } from "../../../src/core/knowledge/skillParser";
import { keywordSearch, type SearchableNote } from "../../../src/services/keywordRetriever";
import {
  createDefaultGuiProviders,
  type RiverGuiAction,
  type RiverGuiChannel,
  type RiverGuiPreviewState,
  type RiverGuiTask,
  type RiverGuiTurn
} from "./guiPreviewModel";
import type { RiverGuiLanguage } from "./i18n";

export interface RiverGuiThreadSummary {
  path: string;
  title: string;
  basename: string;
  content: string;
  channelId?: string;
  timelineEvents?: RiverThreadTimelineEvent[];
}

export interface RiverGuiVaultIndex {
  vaultPath: string;
  riverRoot: string;
  channels?: RiverChannel[];
  threads: RiverGuiThreadSummary[];
  notes: SearchableNote[];
  threadWriters?: Record<string, RiverGuiThreadWriter>;
  actionIndexWriter?: RiverGuiActionIndexWriter;
}

export interface RiverGuiThreadWriter {
  writeMarkdown(markdown: string): Promise<void>;
}

export interface RiverGuiActionIndexWriter {
  writeMarkdown(markdown: string): Promise<void>;
}

export interface BuildGuiStateFromVaultIndexInput {
  index: RiverGuiVaultIndex;
  selectedTaskId?: string;
  prompt?: string;
  language?: RiverGuiLanguage;
}

export function buildGuiStateFromVaultIndex(input: BuildGuiStateFromVaultIndexInput): RiverGuiPreviewState {
  const language = input.language ?? "en";
  const channels = input.index.channels ?? parseChannelMarkdownNotes(input.index.notes.map((note) => ({ path: note.path, content: note.content })), input.index.riverRoot);
  const tasks = input.index.threads.map(toGuiTask);

  if (tasks.length === 0) {
    const emptyTask = createEmptyTask(input.index.riverRoot, language);
    return {
      vaultPath: input.index.vaultPath,
      selectedTask: emptyTask,
      channels: channels.map((channel) => toGuiChannel(channel, 0)),
      tasks: [],
      providers: createDefaultGuiProviders(),
      threadTurns: [],
      context: {
        keywordSources: [],
        memoryFacts: [],
        decisions: []
      },
      openActions: [],
      agentSessions: []
    };
  }

  const selectedTask = tasks.find((task) => task.id === input.selectedTaskId) ?? tasks[0];
  const selectedThread = input.index.threads.find((thread) => thread.path === selectedTask.path) ?? input.index.threads[0];
  const prompt = input.prompt?.trim() || selectedTask.title;
  const notes = input.index.notes.filter((note) => note.path !== selectedThread.path);
  const projectContextFiles = findProjectContextFiles(notes);
  const memoryDocuments = projectContextFiles
    .filter((file) => file.kind === "memory")
    .map((file) => parseMemoryDocument(file.content, { path: file.path }));
  const decisions = projectContextFiles
    .filter((file) => file.kind === "decisions")
    .flatMap((file) => parseDecisionRecords(file.content, file.path));
  const skills = parseSkillDocuments(notes);
  const keywordSources = keywordSearch(notes, prompt, [selectedThread.path], 8);
  const preview = buildContextPreview({
    threadMarkdown: selectedThread.content,
    prompt,
    projectContextFiles,
    memoryDocuments,
    decisions,
    skills,
    keywordSources
  });

  return {
    vaultPath: input.index.vaultPath,
    selectedTask,
    channels: buildGuiChannels(tasks, channels),
    tasks,
    providers: createDefaultGuiProviders(),
    threadTurns: buildThreadTurns(selectedThread.content, preview.keywordSources.map((source) => source.path), language),
    context: {
      keywordSources: preview.keywordSources.map((source) => ({
        path: source.path,
        title: source.title,
        kind: "keyword",
        score: Math.round(source.score),
        excerpt: source.excerpt
      })),
      memoryFacts: preview.memoryFacts.map((fact) => fact.text),
      decisions: preview.decisions.map((decision) => ({
        topic: decision.topic,
        decision: decision.decision,
        status: decision.status
      }))
    },
    openActions: input.index.threads.flatMap(toGuiActions),
    agentSessions: input.index.notes
      ? parseAgentSessionMarkdownNotes(input.index.notes, input.index.riverRoot).map(toGuiAgentSession)
      : []
  };
}

export function toGuiTaskId(path: string): string {
  return path
    .replace(/\.md$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toGuiTask(thread: RiverGuiThreadSummary): RiverGuiTask {
  const actions = extractOpenActions(thread.content);

  return {
    id: toGuiTaskId(thread.path),
    title: thread.title,
    path: thread.path,
    project: thread.channelId ?? inferChannel(thread.content),
    status: actions.length > 0 ? "active" : "waiting",
    provider: inferProvider(thread.content),
    model: extractFrontmatterValue(thread.content, "model") ?? "",
    updatedAt: extractFrontmatterValue(thread.content, "updated") ?? "",
    summary: extractSummary(thread.content),
    openActionCount: actions.length,
    risk: actions.length >= 3 ? "medium" : "low",
    timelineCount: (thread.timelineEvents ?? parseTimelineEvents(thread.content)).length
  };
}

function buildGuiChannels(tasks: RiverGuiTask[], channels: RiverChannel[] = []): RiverGuiChannel[] {
  const counts = new Map<string, number>();
  for (const task of tasks) {
    counts.set(task.project, (counts.get(task.project) ?? 0) + 1);
  }

  const channelById = new Map(channels.map((channel) => [channel.id, channel]));
  const allIds = new Set([...counts.keys(), ...channelById.keys()]);
  return [...allIds]
    .map((id) => toGuiChannel(channelById.get(id), counts.get(id) ?? 0, id))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function toGuiChannel(channel: RiverChannel | undefined, threadCount: number, fallbackId = "default"): RiverGuiChannel {
  return {
    id: channel?.id ?? fallbackId,
    name: channel?.name ?? fallbackId,
    visibility: channel?.visibility ?? "public-internal",
    threadCount,
    ...(channel?.description ? { description: channel.description } : {}),
    ...(channel?.topic ? { topic: channel.topic } : {}),
    ...(channel ? { allowAgentLaunch: channel.policy.allowAgentLaunch, allowPatternMining: channel.policy.allowPatternMining } : {})
  };
}

function toGuiActions(thread: RiverGuiThreadSummary): RiverGuiAction[] {
  return extractOpenActions(thread.content).map((action, index) => ({
    id: `${toGuiTaskId(thread.path)}-action-${index + 1}`,
    text: action.text,
    owner: action.owner ?? "River",
    status: action.status ?? "open",
    sourceThread: thread.title
  }));
}

function toGuiAgentSession(session: RiverAgentSession) {
  return {
    id: session.id,
    agent: toGuiAgentLabel(session.agent.label),
    status: toGuiAgentStatus(session.status),
    repo: session.repo || "unknown repo",
    branch: session.branch || "unknown branch",
    lastEvent: session.lastPrompt || session.status,
    changedFiles: session.changedFiles?.length ?? 0,
    tests: toGuiTestResult(session.testResult)
  };
}

function toGuiAgentLabel(label: string): "Codex" | "Claude Code" | "River" {
  const normalized = label.toLowerCase();
  if (normalized.includes("claude")) {
    return "Claude Code";
  }
  if (normalized.includes("codex")) {
    return "Codex";
  }
  return "River";
}

function toGuiAgentStatus(status: RiverAgentSession["status"]): "running" | "waiting" | "idle" {
  if (status === "running") {
    return "running";
  }
  if (status === "waiting-review" || status === "paused" || status === "queued") {
    return "waiting";
  }
  return "idle";
}

function toGuiTestResult(result: RiverAgentSession["testResult"]): "passed" | "not run" | "failed" {
  if (result === "passed" || result === "failed") {
    return result;
  }
  return "not run";
}

function buildThreadTurns(markdown: string, sourcePaths: string[], language: RiverGuiLanguage): RiverGuiTurn[] {
  const events = parseTimelineEvents(markdown);
  const timelineTurns = events.map((event) => toGuiTurn(event, language));
  const contextTurn: RiverGuiTurn = {
    id: "context-preview",
    role: "river",
    author: "River",
    content:
      language === "zh-CN"
        ? `已从 ${sourcePaths.length} 个关键词来源生成上下文预览。`
        : `Context preview built from ${sourcePaths.length} keyword sources.`,
    timestamp: "",
    sourcePaths,
    eventType: "context-preview",
    badge: language === "zh-CN" ? "上下文" : "Context"
  };
  if (timelineTurns.length > 0) {
    return [...timelineTurns, contextTurn];
  }

  return [
    {
      id: "thread-markdown",
      role: "human",
      author: language === "zh-CN" ? "当前线程" : "Current thread",
      content: compactMarkdown(markdown, 1300),
      timestamp: "",
      eventType: "thread-markdown",
      badge: language === "zh-CN" ? "线程" : "Thread"
    },
    contextTurn
  ];
}

function toGuiTurn(event: RiverThreadTimelineEvent, language: RiverGuiLanguage): RiverGuiTurn {
  return {
    id: event.id,
    role: toTurnRole(event.type),
    author: event.actor,
    content: timelineEventContent(event),
    timestamp: event.timestamp,
    sourcePaths: event.type === "river-response" ? event.sources?.map((source) => source.path) : undefined,
    eventType: event.type,
    badge: timelineEventLabel(event.type, language)
  };
}

function toTurnRole(type: RiverThreadTimelineEvent["type"]): RiverGuiTurn["role"] {
  if (type === "agent-output" || type === "agent-correction") {
    return "agent";
  }
  if (type === "river-response" || type === "pattern-candidate") {
    return "river";
  }
  if (type === "decision" || type === "action" || type === "status-change") {
    return "system";
  }
  return "human";
}

function timelineEventContent(event: RiverThreadTimelineEvent): string {
  if ("body" in event) {
    return event.body;
  }
  if (event.type === "decision") {
    return `${event.topic}: ${event.decision}`;
  }
  if (event.type === "action") {
    return event.text;
  }
  if (event.type === "pattern-candidate") {
    return `${event.title}\n${event.evidence}`;
  }
  if (event.type === "status-change") {
    return `${event.from ?? "unknown"} -> ${event.to}`;
  }
  return "";
}

function timelineEventLabel(type: RiverThreadTimelineEvent["type"], language: RiverGuiLanguage): string {
  const labels: Record<RiverGuiLanguage, Record<RiverThreadTimelineEvent["type"], string>> = {
    en: {
      "user-message": "User",
      "river-response": "River",
      "agent-output": "Agent output",
      "agent-correction": "Correction",
      decision: "Decision",
      action: "Action",
      "pattern-candidate": "Pattern",
      "status-change": "Status"
    },
    "zh-CN": {
      "user-message": "用户",
      "river-response": "River",
      "agent-output": "Agent 输出",
      "agent-correction": "纠偏",
      decision: "决策",
      action: "行动项",
      "pattern-candidate": "Pattern",
      "status-change": "状态"
    }
  };
  return labels[language][type];
}

function createEmptyTask(riverRoot: string, language: RiverGuiLanguage): RiverGuiTask {
  return {
    id: "no-river-threads",
    title: language === "zh-CN" ? "暂无任务线程" : "No task threads",
    path: `${riverRoot}/Threads`,
    project: "River",
    status: "waiting",
    provider: "OpenAI",
    model: "gpt-4.1",
    updatedAt: "",
    summary: language === "zh-CN" ? "当前 Vault 中还没有 River 任务线程。" : "This Vault has no River task threads yet.",
    openActionCount: 0,
    risk: "low",
    timelineCount: 0
  };
}

function inferChannel(markdown: string): string {
  return extractFrontmatterValue(markdown, "channel") ?? "default";
}

function inferProvider(markdown: string): string {
  const value = extractFrontmatterValue(markdown, "provider");
  if (!value) {
    return "OpenAI";
  }

  const normalized = value.toLowerCase();
  if (normalized.includes("anthropic") || normalized.includes("claude")) {
    return "Anthropic";
  }

  if (normalized.includes("gemini") || normalized.includes("google")) {
    return "Gemini";
  }

  return "OpenAI";
}

function extractFrontmatterValue(markdown: string, key: string): string | undefined {
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown)?.[1];
  const source = frontmatter ?? markdown;
  const match = new RegExp(`^\\s*${key}\\s*:\\s*(.+?)\\s*$`, "im").exec(source);
  return match?.[1]?.trim();
}

function extractSummary(markdown: string): string {
  const body = markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\s*/, "");
  const lines = body
    .split(/\r?\n|\r/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .filter((line) => !line.startsWith("---"))
    .filter((line) => !line.startsWith("#"))
    .filter((line) => !/^- \[[ xX]\]/.test(line))
    .filter((line) => !/^\w+:\s/.test(line));
  return compactMarkdown(lines[0] ?? "Markdown task thread", 180);
}

function compactMarkdown(markdown: string, maxCharacters: number): string {
  const normalized = markdown.replace(/\s+/g, " ").trim();
  const characters = Array.from(normalized);
  return characters.length > maxCharacters ? `${characters.slice(0, maxCharacters).join("")}...` : normalized;
}
