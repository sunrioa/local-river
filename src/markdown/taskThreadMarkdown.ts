import { getTaskThreadSections } from "../i18n";
import { sanitizeRiverSources } from "../services/contextBuilder";
import type { RiverLanguage, RiverTurn, TaskThreadMeta } from "../types";

const ACTION_SECTION_NAMES = ["Actions", "行动项"];
const RIVER_TURNS_SECTION_NAMES = ["River Turns", "River 回合"];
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
  }
> = {
  "zh-CN": {
    provider: "提供商",
    model: "模型",
    prompt: "提示词",
    sources: "来源",
    response: "回复",
    noSources: "未使用来源"
  },
  en: {
    provider: "Provider",
    model: "Model",
    prompt: "Prompt",
    sources: "Sources",
    response: "Response",
    noSources: "No sources used"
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
  return `---\nriver:\n  type: task-thread\n  status: ${meta.status}\n  provider: ${meta.providerId}\n  model: ${meta.model}\n  created: ${meta.created}\n  updated: ${meta.updated}\n  tags:\n    - river\n---\n\n# ${meta.title}\n\n${sectionBody}`;
}

export function appendRiverTurn(markdown: string, turn: RiverTurn, language: RiverLanguage = inferTaskThreadLanguage(markdown)): string {
  const copy = RIVER_TURN_COPY[language];
  const sources = sanitizeRiverSources(turn.sources)
    .map((source) => `- [[${source.path}|${source.title}]] (score: ${source.score}) - ${source.excerpt}`)
    .join("\n");
  const block = `\n### ${turn.timestamp}\n\n- ${copy.provider}: ${turn.providerId}\n- ${copy.model}: ${turn.model}\n\n#### ${copy.prompt}\n\n${quoteMarkdownBlock(turn.prompt)}\n\n#### ${copy.sources}\n\n${sources || `- ${copy.noSources}`}\n\n#### ${copy.response}\n\n${quoteMarkdownBlock(turn.response)}\n`;
  return insertIntoSection(markdown, getExistingSectionName(markdown, RIVER_TURNS_SECTION_NAMES), block);
}

export function extractOpenActions(markdown: string): OpenAction[] {
  return ACTION_SECTION_NAMES.flatMap((section) =>
    getSectionBody(markdown, section)
      .split(/\r?\n/)
      .filter((line) => /^- \[ \] .+/.test(line))
      .map((raw) => ({ raw, text: raw.replace(/^- \[ \] /, "").trim() }))
  );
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
