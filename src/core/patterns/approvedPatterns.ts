export interface RiverApprovedPattern {
  id: string;
  title: string;
  sourceThread: string;
  evidence: string;
  approvedBy: string;
  approvedAt: string;
  path?: string;
}

export interface ApprovedPatternMarkdownNote {
  path: string;
  content: string;
}

export interface CreateApprovedPatternInput {
  title: string;
  sourceThread: string;
  evidence: string;
  approvedBy?: string;
  approvedAt?: string;
}

export function createApprovedPattern(input: CreateApprovedPatternInput): RiverApprovedPattern {
  const approvedAt = input.approvedAt ?? new Date().toISOString();
  const title = safeText(input.title) || "Untitled pattern";
  return {
    id: slugifyPatternTitle(title),
    title,
    sourceThread: safeText(input.sourceThread) || "unknown",
    evidence: input.evidence.trim() || "No evidence captured.",
    approvedBy: safeText(input.approvedBy ?? "reviewer") || "reviewer",
    approvedAt
  };
}

export function createApprovedPatternMarkdown(pattern: RiverApprovedPattern): string {
  return [
    "---",
    "type: river-pattern",
    "status: approved",
    `id: ${escapeFrontmatterValue(pattern.id)}`,
    `title: ${escapeFrontmatterValue(pattern.title)}`,
    `sourceThread: ${escapeFrontmatterValue(pattern.sourceThread)}`,
    `approvedBy: ${escapeFrontmatterValue(pattern.approvedBy)}`,
    `approvedAt: ${escapeFrontmatterValue(pattern.approvedAt)}`,
    "---",
    "",
    `# ${pattern.title}`,
    "",
    "## Source",
    "",
    `[[${pattern.sourceThread}|${pattern.sourceThread.split("/").pop()?.replace(/\.md$/i, "") ?? pattern.sourceThread}]]`,
    "",
    "## Evidence",
    "",
    quoteMarkdownBlock(pattern.evidence),
    ""
  ].join("\n");
}

export function parseApprovedPatternMarkdown(note: ApprovedPatternMarkdownNote): RiverApprovedPattern | undefined {
  const frontmatter = extractFrontmatter(note.content);
  if (!frontmatter || frontmatter.status !== "approved") {
    return undefined;
  }

  const title = frontmatter.title ?? extractMarkdownTitle(note.content) ?? stripMarkdownExtension(note.path.split("/").pop() ?? note.path);
  const evidence = unquoteMarkdownBlock(getSectionBody(note.content, "Evidence")) || getSectionBody(note.content, "证据").trim();
  return {
    id: frontmatter.id ?? slugifyPatternTitle(title),
    title,
    sourceThread: frontmatter.sourceThread ?? "",
    evidence,
    approvedBy: frontmatter.approvedBy ?? "reviewer",
    approvedAt: frontmatter.approvedAt ?? new Date(0).toISOString(),
    path: note.path
  };
}

export function parseApprovedPatternMarkdownNotes(notes: ApprovedPatternMarkdownNote[], riverRoot = "River"): RiverApprovedPattern[] {
  return notes
    .filter((note) => isApprovedPatternMarkdownPath(note.path, riverRoot))
    .map(parseApprovedPatternMarkdown)
    .filter((pattern): pattern is RiverApprovedPattern => !!pattern)
    .sort((a, b) => a.title.localeCompare(b.title));
}

export function isApprovedPatternMarkdownPath(path: string, riverRoot = "River"): boolean {
  const normalized = normalizePath(path);
  return normalized.startsWith(`${normalizePath(riverRoot)}/Patterns/approved/`) && normalized.toLowerCase().endsWith(".md");
}

export function slugifyPatternTitle(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-+|-+$/g, "") || "untitled-pattern";
}

function extractFrontmatter(markdown: string): Record<string, string> | undefined {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown);
  if (!match) {
    return undefined;
  }

  const entries: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n|\r/)) {
    const parsed = /^\s*([A-Za-z][\w-]*)\s*:\s*(.*?)\s*$/.exec(line);
    if (parsed) {
      entries[parsed[1]] = unquoteFrontmatterValue(parsed[2]);
    }
  }
  return entries;
}

function getSectionBody(markdown: string, section: string): string {
  const heading = escapeRegExp(section);
  const match = new RegExp(`(^|\\n)## ${heading}[ \\t]*(?:\\r?\\n|$)`).exec(markdown);
  if (!match) {
    return "";
  }

  const bodyStart = match.index + match[0].length;
  const nextHeading = /\n## [^\n]*(?:\r?\n|$)/.exec(markdown.slice(bodyStart));
  return markdown.slice(bodyStart, nextHeading ? bodyStart + nextHeading.index : markdown.length);
}

function extractMarkdownTitle(markdown: string): string | undefined {
  return /^#\s+(.+?)\s*$/m.exec(markdown)?.[1]?.trim();
}

function quoteMarkdownBlock(markdown: string): string {
  return (markdown.trim() || "No evidence captured.")
    .split(/\r?\n|\r/)
    .map((line) => (line.length > 0 ? `> ${line}` : ">"))
    .join("\n");
}

function unquoteMarkdownBlock(markdown: string): string {
  return markdown
    .split(/\r?\n|\r/)
    .filter((line) => line.startsWith(">"))
    .map((line) => line.replace(/^>\s?/, ""))
    .join("\n")
    .trim();
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
}

function stripMarkdownExtension(value: string): string {
  return value.replace(/\.md$/i, "");
}

function escapeFrontmatterValue(value: string): string {
  return /[:\n\r]/.test(value) ? JSON.stringify(value) : value;
}

function unquoteFrontmatterValue(value: string): string {
  const trimmed = value.trim();
  if (!trimmed.startsWith('"')) {
    return trimmed;
  }

  try {
    return JSON.parse(trimmed) as string;
  } catch {
    return trimmed.replace(/^"|"$/g, "");
  }
}

function safeText(value: string): string {
  return value.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
