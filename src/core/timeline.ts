import type { RiverThreadTimelineEvent } from "./schema/timeline";

const TIMELINE_SECTION_NAMES = ["Timeline", "时间线"];
const TIMELINE_EVENT_TYPES = new Set<RiverThreadTimelineEvent["type"]>([
  "user-message",
  "river-response",
  "agent-output",
  "agent-correction",
  "decision",
  "action",
  "pattern-candidate",
  "status-change"
]);

export function createTimelineEventId(type: RiverThreadTimelineEvent["type"], timestamp = new Date().toISOString()): string {
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${type}-${timestamp.replace(/[^0-9]/g, "").slice(0, 14)}-${suffix}`;
}

export function parseTimelineEvents(markdown: string): RiverThreadTimelineEvent[] {
  const body = TIMELINE_SECTION_NAMES.map((section) => getSectionBody(markdown, section)).find((sectionBody) => sectionBody.trim());
  if (!body) {
    return [];
  }

  return splitTimelineBlocks(body)
    .map(parseTimelineBlock)
    .filter((event): event is RiverThreadTimelineEvent => !!event);
}

function splitTimelineBlocks(markdown: string): string[] {
  return markdown
    .split(/\n### /)
    .slice(1)
    .map((block) => `### ${block}`)
    .filter((block) => block.trim().length > 0);
}

function parseTimelineBlock(block: string): RiverThreadTimelineEvent | undefined {
  const heading = /^###\s+(.+?)\s+·\s+([a-z-]+)\s*$/m.exec(block);
  if (!heading) {
    return undefined;
  }

  const timestamp = heading[1].trim();
  const type = heading[2].trim() as RiverThreadTimelineEvent["type"];
  if (!TIMELINE_EVENT_TYPES.has(type)) {
    return undefined;
  }

  const id = readListValue(block, "id") ?? createTimelineEventId(type, timestamp);
  const actor = readListValue(block, "actor") ?? "River";
  const summary = readListValue(block, "summary");
  const body = unquoteMarkdownBlock(block);
  const base = {
    id,
    type,
    timestamp,
    actor,
    ...(summary ? { summary } : {})
  };

  if (type === "user-message") {
    return { ...base, type, body };
  }
  if (type === "river-response") {
    return {
      ...base,
      type,
      body,
      ...(readListValue(block, "provider") ? { providerId: readListValue(block, "provider") } : {}),
      ...(readListValue(block, "model") ? { model: readListValue(block, "model") } : {})
    };
  }
  if (type === "agent-output") {
    return {
      ...base,
      type,
      sessionId: readListValue(block, "session") ?? "",
      stream: parseStream(readListValue(block, "stream")),
      body
    };
  }
  if (type === "agent-correction") {
    return {
      ...base,
      type,
      sessionId: readListValue(block, "session") ?? "",
      body,
      ...(readListValue(block, "mode") ? { mode: parseCorrectionMode(readListValue(block, "mode")) } : {}),
      ...(readListValue(block, "delivered") ? { delivered: parseBoolean(readListValue(block, "delivered")) } : {})
    };
  }
  if (type === "decision") {
    return {
      ...base,
      type,
      topic: readListValue(block, "topic") ?? "Untitled decision",
      status: parseDecisionStatus(readListValue(block, "status")),
      decision: body
    };
  }
  if (type === "action") {
    return {
      ...base,
      type,
      text: body,
      status: parseActionStatus(readListValue(block, "status")),
      ...(readListValue(block, "owner") ? { owner: readListValue(block, "owner") } : {})
    };
  }
  if (type === "pattern-candidate") {
    return {
      ...base,
      type,
      title: readListValue(block, "title") ?? "Untitled pattern candidate",
      status: parsePatternStatus(readListValue(block, "status")),
      evidence: body
    };
  }
  if (type === "status-change") {
    return {
      ...base,
      type,
      to: readListValue(block, "to") ?? "unknown",
      ...(readListValue(block, "from") ? { from: readListValue(block, "from") } : {})
    };
  }

  return undefined;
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

function parseStream(value: string | undefined): "stdout" | "stderr" | "terminal" | "river" {
  return value === "stdout" || value === "stderr" || value === "terminal" || value === "river" ? value : "river";
}

function parseCorrectionMode(value: string | undefined): "comment" | "inject-next-turn" | "pause-for-review" | "stop" | undefined {
  return value === "comment" || value === "inject-next-turn" || value === "pause-for-review" || value === "stop" ? value : undefined;
}

function parseDecisionStatus(value: string | undefined): "accepted" | "proposed" | "rejected" | "superseded" {
  return value === "accepted" || value === "rejected" || value === "superseded" ? value : "proposed";
}

function parseActionStatus(value: string | undefined): "open" | "blocked" | "done" {
  return value === "blocked" || value === "done" ? value : "open";
}

function parsePatternStatus(value: string | undefined): "candidate" | "approved" | "rejected" {
  return value === "approved" || value === "rejected" ? value : "candidate";
}

function parseBoolean(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === "true";
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
