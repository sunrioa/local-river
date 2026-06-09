import { getTaskThreadSections } from "../i18n";
import { createTimelineEventId, parseTimelineEvents } from "../core/timeline";
import { sanitizeRiverSources } from "../services/contextBuilder";
import type { RiverThreadTimelineEvent } from "../core/schema/timeline";
import type { RiverLanguage, RiverTurn, TaskThreadMeta } from "../types";

const ACTION_SECTION_NAMES = ["Actions", "行动项"];
const RIVER_TURNS_SECTION_NAMES = ["River Turns", "River 回合"];
const TIMELINE_SECTION_NAMES = ["Timeline", "时间线"];
const FINAL_SUMMARY_SECTION_NAMES = ["Final Summary", "最终总结"];
const PATTERN_CANDIDATES_SECTION_NAMES = ["Pattern Candidates", "Pattern 候选"];
const RIVER_TURN_COPY: Record<
  RiverLanguage,
  {
    provider: string;
    model: string;
    prompt: string;
    sources: string;
    response: string;
    noSources: string;
    timelinePromptSummary: string;
    timelineResponseSummary: string;
  }
> = {
  "zh-CN": {
    provider: "提供商",
    model: "模型",
    prompt: "提示词",
    sources: "来源",
    response: "回复",
    noSources: "未使用来源",
    timelinePromptSummary: "用户向 River 提问",
    timelineResponseSummary: "River 返回回复"
  },
  en: {
    provider: "Provider",
    model: "Model",
    prompt: "Prompt",
    sources: "Sources",
    response: "Response",
    noSources: "No sources used",
    timelinePromptSummary: "User asked River",
    timelineResponseSummary: "River responded"
  }
};
const FINAL_SUMMARY_COPY: Record<
  RiverLanguage,
  {
    completedActions: string;
    remainingActions: string;
    decisions: string;
    sources: string;
    none: string;
    candidateStatus: string;
    candidateSource: string;
    currentTaskThread: string;
    untitledPatternCandidate: string;
  }
> = {
  "zh-CN": {
    completedActions: "已完成行动项",
    remainingActions: "剩余行动项",
    decisions: "决策摘要",
    sources: "来源",
    none: "无",
    candidateStatus: "状态",
    candidateSource: "来源",
    currentTaskThread: "当前任务线程",
    untitledPatternCandidate: "未命名 Pattern 候选"
  },
  en: {
    completedActions: "Completed actions",
    remainingActions: "Remaining actions",
    decisions: "Decision summary",
    sources: "Sources",
    none: "None",
    candidateStatus: "status",
    candidateSource: "source",
    currentTaskThread: "current task thread",
    untitledPatternCandidate: "Untitled pattern candidate"
  }
};

export interface OpenAction {
  text: string;
  raw: string;
  status?: "open" | "blocked";
  owner?: string;
  source?: "actions-section" | "timeline";
}

export interface FinalSummaryInput {
  conclusion: string;
  completedActions: string[];
  remainingActions: string[];
  decisions: string[];
  patternCandidates: string[];
  sources: string[];
}

export function createTaskThreadMarkdown(meta: TaskThreadMeta, language: RiverLanguage = "zh-CN"): string {
  const sectionBody = getTaskThreadSections(language).map((section) => `## ${section}\n`).join("\n");
  const channel = meta.channelId ?? "default";
  return `---\nriver:\n  type: task-thread\n  status: ${meta.status}\n  channel: ${channel}\n  provider: ${meta.providerId}\n  model: ${meta.model}\n  created: ${meta.created}\n  updated: ${meta.updated}\n  tags:\n    - river\n---\n\n# ${meta.title}\n\n${sectionBody}`;
}

export function appendRiverTurn(markdown: string, turn: RiverTurn, language: RiverLanguage = inferTaskThreadLanguage(markdown)): string {
  const copy = RIVER_TURN_COPY[language];
  const sources = sanitizeRiverSources(turn.sources)
    .map((source) => `- [[${source.path}|${source.title}]] (score: ${source.score}) - ${source.excerpt}`)
    .join("\n");
  const block = `\n### ${turn.timestamp}\n\n- ${copy.provider}: ${turn.providerId}\n- ${copy.model}: ${turn.model}\n\n#### ${copy.prompt}\n\n${quoteMarkdownBlock(turn.prompt)}\n\n#### ${copy.sources}\n\n${sources || `- ${copy.noSources}`}\n\n#### ${copy.response}\n\n${quoteMarkdownBlock(turn.response)}\n`;
  const withTurn = insertIntoSection(markdown, getExistingSectionName(markdown, RIVER_TURNS_SECTION_NAMES), block);
  const timestamp = turn.timestamp || new Date().toISOString();
  const withPromptEvent = appendTimelineEvent(withTurn, {
    id: createTimelineEventId("user-message", timestamp),
    type: "user-message",
    timestamp,
    actor: "user",
    summary: copy.timelinePromptSummary,
    body: turn.prompt
  });
  return appendTimelineEvent(withPromptEvent, {
    id: createTimelineEventId("river-response", timestamp),
    type: "river-response",
    timestamp,
    actor: "River",
    summary: copy.timelineResponseSummary,
    providerId: turn.providerId,
    model: turn.model,
    prompt: turn.prompt,
    sources: turn.sources,
    body: turn.response
  });
}

export function appendTimelineEvent(markdown: string, event: RiverThreadTimelineEvent): string {
  return insertIntoSection(markdown, getExistingSectionName(markdown, TIMELINE_SECTION_NAMES), formatTimelineEvent(event));
}

export function updateTaskThreadProvider(markdown: string, providerId: string, model: string, updated: string): string {
  return updateFrontmatterScalar(updateFrontmatterScalar(updateFrontmatterScalar(markdown, "provider", providerId), "model", model), "updated", updated);
}

export function extractOpenActions(markdown: string): OpenAction[] {
  const sectionActions = ACTION_SECTION_NAMES.flatMap((section) =>
    getSectionBody(markdown, section)
      .split(/\r?\n/)
      .filter((line) => /^- \[ \] .+/.test(line))
      .map((raw) => ({ raw, text: raw.replace(/^- \[ \] /, "").trim(), status: "open" as const, source: "actions-section" as const }))
  );
  const timelineActions = parseTimelineEvents(markdown)
    .filter((event): event is Extract<RiverThreadTimelineEvent, { type: "action" }> & { status: "open" | "blocked" } =>
      event.type === "action" && event.status !== "done"
    )
    .map((event) => {
      const text = sanitizeActionIndexText(event.text);
      return {
        text,
        raw: formatTimelineActionIndexLine(text, event.status, event.owner),
        status: event.status,
        ...(event.owner ? { owner: event.owner } : {}),
        source: "timeline" as const
      };
    });

  return [...sectionActions, ...timelineActions];
}

export function appendFinalSummary(markdown: string, summary: FinalSummaryInput, language: RiverLanguage = inferTaskThreadLanguage(markdown)): string {
  const copy = FINAL_SUMMARY_COPY[language];
  const block = `\n${quoteMarkdownBlock(summary.conclusion)}\n\n### ${copy.completedActions}\n\n${toList(summary.completedActions, language)}\n\n### ${copy.remainingActions}\n\n${toList(summary.remainingActions, language)}\n\n### ${copy.decisions}\n\n${toList(summary.decisions, language)}\n\n### ${copy.sources}\n\n${toList(summary.sources, language)}\n`;
  const withSummary = insertIntoSection(markdown, getExistingSectionName(markdown, FINAL_SUMMARY_SECTION_NAMES), block);
  const candidates = summary.patternCandidates
    .map((candidate) => `\n### ${toSafeHeadingLine(candidate, language)}\n\n- ${copy.candidateStatus}: candidate\n- ${copy.candidateSource}: ${copy.currentTaskThread}\n`)
    .join("\n");
  return insertIntoSection(withSummary, getExistingSectionName(withSummary, PATTERN_CANDIDATES_SECTION_NAMES), candidates);
}

export function insertIntoSection(markdown: string, section: string, block: string): string {
  const range = findSectionRange(markdown, section);
  if (!range) {
    const heading = `## ${section}`;
    return `${markdown.trimEnd()}\n\n${heading}\n${block}`;
  }
  return `${markdown.slice(0, range.bodyEnd).trimEnd()}\n${block}\n${markdown.slice(range.bodyEnd).trimStart()}`;
}

function getSectionBody(markdown: string, section: string): string {
  const range = findSectionRange(markdown, section);
  return range ? markdown.slice(range.bodyStart, range.bodyEnd) : "";
}

function updateFrontmatterScalar(markdown: string, key: string, value: string): string {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown);
  if (!match) {
    return markdown;
  }

  const scalar = sanitizeYamlScalar(value);
  const body = match[1];
  const keyPattern = new RegExp(`^(\\s*)${escapeRegExp(key)}\\s*:\\s*.*$`, "m");
  const updatedBody = keyPattern.test(body)
    ? body.replace(keyPattern, `$1${key}: ${scalar}`)
    : `${body.trimEnd()}\n  ${key}: ${scalar}`;

  return `${markdown.slice(0, match.index)}---\n${updatedBody}\n---${markdown.slice(match[0].length)}`;
}

function sanitizeYamlScalar(value: string): string {
  return value.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim() || "unknown";
}

function formatTimelineEvent(event: RiverThreadTimelineEvent): string {
  const body = timelineEventBody(event);
  const details = timelineEventDetails(event);
  return [
    "",
    `### ${event.timestamp} · ${event.type}`,
    "",
    `- id: ${event.id}`,
    `- actor: ${event.actor}`,
    ...(event.summary ? [`- summary: ${event.summary}`] : []),
    ...details,
    "",
    body ? quoteMarkdownBlock(body) : ""
  ].join("\n");
}

function timelineEventBody(event: RiverThreadTimelineEvent): string {
  if ("body" in event) {
    return event.body;
  }
  if (event.type === "decision") {
    return event.decision;
  }
  if (event.type === "action") {
    return event.text;
  }
  if (event.type === "pattern-candidate") {
    return event.evidence;
  }
  if (event.type === "status-change") {
    return `${event.from ?? "unknown"} -> ${event.to}`;
  }
  return "";
}

function timelineEventDetails(event: RiverThreadTimelineEvent): string[] {
  if (event.type === "river-response") {
    const sources = sanitizeRiverSources(event.sources ?? []);
    return [
      ...(event.providerId ? [`- provider: ${event.providerId}`] : []),
      ...(event.model ? [`- model: ${event.model}`] : []),
      ...(sources.length ? [`- sources: ${sources.map((source) => source.path).join(", ")}`] : [])
    ];
  }
  if (event.type === "agent-output") {
    return [`- session: ${event.sessionId}`, `- stream: ${event.stream}`];
  }
  if (event.type === "agent-correction") {
    return [
      `- session: ${event.sessionId}`,
      ...(event.mode ? [`- mode: ${event.mode}`] : []),
      ...(event.delivered !== undefined ? [`- delivered: ${event.delivered ? "true" : "false"}`] : [])
    ];
  }
  if (event.type === "decision") {
    return [`- topic: ${event.topic}`, `- status: ${event.status}`];
  }
  if (event.type === "action") {
    return [`- status: ${event.status}`, ...(event.owner ? [`- owner: ${event.owner}`] : [])];
  }
  if (event.type === "pattern-candidate") {
    return [`- title: ${event.title}`, `- status: ${event.status}`];
  }
  if (event.type === "status-change") {
    return [`- to: ${event.to}`, ...(event.from ? [`- from: ${event.from}`] : [])];
  }
  return [];
}

function getExistingSectionName(markdown: string, sections: string[]): string {
  return sections.find((section) => findSectionRange(markdown, section)) ?? sections[0];
}

function findSectionRange(markdown: string, section: string): { bodyStart: number; bodyEnd: number } | undefined {
  const heading = escapeRegExp(section);
  const headingRegex = new RegExp(`(^|\\n)## ${heading}[ \\t]*(?:\\r?\\n|$)`);
  const match = headingRegex.exec(markdown);
  if (!match) {
    return undefined;
  }
  const bodyStart = match.index + match[0].length;
  const nextHeading = /\n## [^\n]*(?:\r?\n|$)/.exec(markdown.slice(bodyStart));
  return {
    bodyStart,
    bodyEnd: nextHeading ? bodyStart + nextHeading.index : markdown.length
  };
}

function quoteMarkdownBlock(markdown: string): string {
  return markdown
    .split(/\r\n|\n|\r/)
    .map((line) => (line.length > 0 ? `> ${line}` : ">"))
    .join("\n");
}

function toList(items: string[], language: RiverLanguage): string {
  return items.length > 0 ? items.map(toListItem).join("\n") : `- ${FINAL_SUMMARY_COPY[language].none}`;
}

function toListItem(item: string): string {
  const [firstLine = "", ...continuationLines] = item.split(/\r?\n|\r/);
  return [`- ${firstLine}`, ...continuationLines.map((line) => `  ${line}`)].join("\n");
}

function toSafeHeadingLine(value: string, language: RiverLanguage): string {
  const heading = value
    .split(/\r?\n|\r/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join(" ")
    .replace(/[ \t]+/g, " ");
  return heading || FINAL_SUMMARY_COPY[language].untitledPatternCandidate;
}

function formatTimelineActionIndexLine(text: string, status: "open" | "blocked", owner: string | undefined): string {
  return [
    `- [ ] ${text}`,
    ...(status === "blocked" ? ["  - status: blocked"] : []),
    ...(owner ? [`  - owner: ${sanitizeActionIndexText(owner)}`] : [])
  ].join("\n");
}

function sanitizeActionIndexText(value: string): string {
  const normalized = value
    .split(/\r?\n|\r/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join(" ")
    .replace(/[ \t]+/g, " ");
  return normalized || "Untitled action";
}

function inferTaskThreadLanguage(markdown: string): RiverLanguage {
  const chineseSections = [
    ...RIVER_TURNS_SECTION_NAMES.slice(1),
    ...FINAL_SUMMARY_SECTION_NAMES.slice(1),
    ...PATTERN_CANDIDATES_SECTION_NAMES.slice(1),
    ...ACTION_SECTION_NAMES.slice(1)
  ];
  if (chineseSections.some((section) => findSectionRange(markdown, section))) {
    return "zh-CN";
  }

  const englishSections = [
    RIVER_TURNS_SECTION_NAMES[0],
    FINAL_SUMMARY_SECTION_NAMES[0],
    PATTERN_CANDIDATES_SECTION_NAMES[0],
    ACTION_SECTION_NAMES[0]
  ];
  if (englishSections.some((section) => findSectionRange(markdown, section))) {
    return "en";
  }

  return "zh-CN";
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
