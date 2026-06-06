import type { RiverTurn, TaskThreadMeta } from "../types";

const SECTIONS = [
  "Current Goal",
  "Background",
  "Known Constraints",
  "Pinned Context",
  "Investigation Log",
  "River Turns",
  "Decisions",
  "Actions",
  "Pattern Candidates",
  "Final Summary"
];

export interface OpenAction {
  text: string;
  raw: string;
}

export function createTaskThreadMarkdown(meta: TaskThreadMeta): string {
  const sectionBody = SECTIONS.map((section) => `## ${section}\n`).join("\n");
  return `---\nriver:\n  type: task-thread\n  status: ${meta.status}\n  provider: ${meta.providerId}\n  model: ${meta.model}\n  created: ${meta.created}\n  updated: ${meta.updated}\n  tags:\n    - river\n---\n\n# ${meta.title}\n\n${sectionBody}`;
}

export function appendRiverTurn(markdown: string, turn: RiverTurn): string {
  const sources = turn.sources
    .map((source) => `- [[${source.path}|${source.title}]] (score: ${source.score}) - ${source.excerpt}`)
    .join("\n");
  const block = `\n### ${turn.timestamp}\n\n- Provider: ${turn.providerId}\n- Model: ${turn.model}\n\n#### Prompt\n\n${turn.prompt}\n\n#### Sources\n\n${sources || "- No sources used"}\n\n#### Response\n\n${turn.response}\n`;
  return insertIntoSection(markdown, "River Turns", block);
}

export function extractOpenActions(markdown: string): OpenAction[] {
  return markdown
    .split(/\r?\n/)
    .filter((line) => /^- \[ \] .+/.test(line.trim()))
    .map((raw) => ({ raw, text: raw.replace(/^- \[ \] /, "").trim() }));
}

export function insertIntoSection(markdown: string, section: string, block: string): string {
  const heading = `## ${section}`;
  const index = markdown.indexOf(heading);
  if (index === -1) {
    return `${markdown.trimEnd()}\n\n${heading}\n${block}`;
  }
  const start = index + heading.length;
  const nextHeading = markdown.slice(start).search(/\n## /);
  if (nextHeading === -1) {
    return `${markdown.slice(0, start).trimEnd()}\n${block}\n`;
  }
  const insertAt = start + nextHeading;
  return `${markdown.slice(0, insertAt).trimEnd()}\n${block}\n${markdown.slice(insertAt).trimStart()}`;
}
