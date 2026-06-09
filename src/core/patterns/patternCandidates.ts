export interface RiverPatternCandidate {
  title: string;
  sourceThread: string;
  evidence: string;
  status: "candidate";
}

const PATTERN_SECTION_NAMES = ["Pattern Candidates", "Pattern 候选"];

export function extractPatternCandidatesFromThread(input: {
  path: string;
  title: string;
  markdown: string;
}): RiverPatternCandidate[] {
  return [...extractTimelinePatternCandidates(input), ...extractSectionPatternCandidates(input)];
}

export function createPatternCandidatesMarkdown(candidates: RiverPatternCandidate[]): string {
  const sorted = [...candidates].sort((a, b) => a.title.localeCompare(b.title));
  return [
    "# River Pattern Candidates",
    "",
    ...sorted.flatMap((candidate) => [
      `## ${safeHeading(candidate.title)}`,
      "",
      `- status: ${candidate.status}`,
      `- source: [[${candidate.sourceThread}|${candidate.sourceThread.split("/").pop()?.replace(/\.md$/i, "") ?? candidate.sourceThread}]]`,
      "",
      "### Evidence",
      "",
      quoteMarkdownBlock(candidate.evidence),
      ""
    ])
  ].join("\n");
}

function extractTimelinePatternCandidates(input: { path: string; markdown: string }): RiverPatternCandidate[] {
  const candidates: RiverPatternCandidate[] = [];
  const blocks = input.markdown.split(/\n### /).slice(1).map((block) => `### ${block}`);
  for (const block of blocks) {
    if (!/^### .+ · pattern-candidate/m.test(block)) {
      continue;
    }

    const title = readListValue(block, "title") ?? "Untitled pattern candidate";
    const status = readListValue(block, "status");
    if (status && status !== "candidate") {
      continue;
    }

    candidates.push({
      title,
      sourceThread: input.path,
      evidence: unquoteMarkdownBlock(block),
      status: "candidate"
    });
  }
  return candidates;
}

function extractSectionPatternCandidates(input: { path: string; markdown: string }): RiverPatternCandidate[] {
  return PATTERN_SECTION_NAMES.flatMap((section) => {
    const body = getSectionBody(input.markdown, section);
    if (!body.trim()) {
      return [];
    }

    return body
      .split(/\n### /)
      .slice(1)
      .map((block) => `### ${block}`)
      .filter((block) => {
        const status = readListValue(block, "status") ?? readListValue(block, "状态");
        return !status || status === "candidate";
      })
      .map((block) => {
        const title = /^###\s+(.+?)\s*$/m.exec(block)?.[1]?.trim() ?? "Untitled pattern candidate";
        return {
          title,
          sourceThread: input.path,
          evidence: block.replace(/^###\s+.+?\s*$/m, "").trim(),
          status: "candidate" as const
        };
      });
  });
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

function readListValue(markdown: string, key: string): string | undefined {
  return new RegExp(`^- ${escapeRegExp(key)}:\\s*(.+?)\\s*$`, "im").exec(markdown)?.[1]?.trim();
}

function unquoteMarkdownBlock(markdown: string): string {
  return markdown
    .split(/\r?\n|\r/)
    .filter((line) => line.startsWith(">"))
    .map((line) => line.replace(/^>\s?/, ""))
    .join("\n")
    .trim();
}

function quoteMarkdownBlock(markdown: string): string {
  return (markdown.trim() || "No evidence captured.")
    .split(/\r?\n|\r/)
    .map((line) => (line ? `> ${line}` : ">"))
    .join("\n");
}

function safeHeading(value: string): string {
  return value.replace(/\s+/g, " ").trim() || "Untitled pattern candidate";
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
