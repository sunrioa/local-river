import { getTaskThreadSections } from "../i18n";
import { sanitizeRiverSources } from "../services/contextBuilder";
import type { RiverLanguage, RiverTurn, TaskThreadMeta } from "../types";

const ACTION_SECTION_NAMES = ["Actions", "行动项"];
const RIVER_TURNS_SECTION_NAMES = ["River Turns", "River 回合"];
const FINAL_SUMMARY_SECTION_NAMES = ["Final Summary", "最终总结"];
const PATTERN_CANDIDATES_SECTION_NAMES = ["Pattern Candidates", "Pattern 候选"];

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

export function createTaskThreadMarkdown(meta: TaskThreadMeta, language: RiverLanguage = "en"): string {
  const sectionBody = getTaskThreadSections(language).map((section) => `## ${section}\n`).join("\n");
  return `---\nriver:\n  type: task-thread\n  status: ${meta.status}\n  provider: ${meta.providerId}\n  model: ${meta.model}\n  created: ${meta.created}\n  updated: ${meta.updated}\n  tags:\n    - river\n---\n\n# ${meta.title}\n\n${sectionBody}`;
}

export function appendRiverTurn(markdown: string, turn: RiverTurn): string {
  const sources = sanitizeRiverSources(turn.sources)
    .map((source) => `- [[${source.path}|${source.title}]] (score: ${source.score}) - ${source.excerpt}`)
    .join("\n");
  const block = `\n### ${turn.timestamp}\n\n- Provider: ${turn.providerId}\n- Model: ${turn.model}\n\n#### Prompt\n\n${quoteMarkdownBlock(turn.prompt)}\n\n#### Sources\n\n${sources || "- No sources used"}\n\n#### Response\n\n${quoteMarkdownBlock(turn.response)}\n`;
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

export function appendFinalSummary(markdown: string, summary: FinalSummaryInput): string {
  const block = `\n${quoteMarkdownBlock(summary.conclusion)}\n\n### Completed actions\n\n${toList(summary.completedActions)}\n\n### Remaining actions\n\n${toList(summary.remainingActions)}\n\n### Decision summary\n\n${toList(summary.decisions)}\n\n### Sources\n\n${toList(summary.sources)}\n`;
  const withSummary = insertIntoSection(markdown, getExistingSectionName(markdown, FINAL_SUMMARY_SECTION_NAMES), block);
  const candidates = summary.patternCandidates
    .map((candidate) => `\n### ${toSafeHeadingLine(candidate)}\n\n- status: candidate\n- source: current task thread\n`)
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

function toList(items: string[]): string {
  return items.length > 0 ? items.map(toListItem).join("\n") : "- None";
}

function toListItem(item: string): string {
  const [firstLine = "", ...continuationLines] = item.split(/\r?\n|\r/);
  return [`- ${firstLine}`, ...continuationLines.map((line) => `  ${line}`)].join("\n");
}

function toSafeHeadingLine(value: string): string {
  const heading = value
    .split(/\r?\n|\r/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join(" ")
    .replace(/[ \t]+/g, " ");
  return heading || "Untitled pattern candidate";
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
