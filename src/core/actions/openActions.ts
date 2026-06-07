import { extractOpenActions } from "../../markdown/taskThreadMarkdown";
import type { RiverLanguage } from "../../types";

export interface ThreadActionSource {
  path: string;
  title: string;
  markdown: string;
}

const ACTION_SYNC_COPY: Record<RiverLanguage, { heading: string; empty: string; source: string }> = {
  "zh-CN": {
    heading: "未完成行动项",
    empty: "没有未完成行动项。",
    source: "来源"
  },
  en: {
    heading: "Open Actions",
    empty: "No open actions.",
    source: "source"
  }
};

export function syncOpenActionsMarkdown(sources: ThreadActionSource[], language: RiverLanguage = "zh-CN"): string {
  const copy = ACTION_SYNC_COPY[language];
  const sections = sources
    .map((source) => {
      const actions = extractOpenActions(source.markdown);
      if (actions.length === 0) {
        return "";
      }

      const sourceLink = formatSourceLink(source);
      const body = actions.map((action) => `${action.raw}\n  - ${copy.source}: ${sourceLink}`).join("\n");
      return `## ${sourceLink}\n\n${body}`;
    })
    .filter(Boolean);

  if (sections.length === 0) {
    return `# ${copy.heading}\n\n${copy.empty}\n`;
  }

  return `# ${copy.heading}\n\n${sections.join("\n\n")}\n`;
}

export function isTaskThreadMarkdownPath(path: string, riverRoot: string): boolean {
  const normalizedRoot = normalizePath(riverRoot || "River");
  const normalizedPath = normalizePath(path);
  return normalizedPath.startsWith(`${normalizedRoot}/Threads/`) && normalizedPath.endsWith(".md");
}

function formatSourceLink(source: ThreadActionSource): string {
  return `[[${sanitizeWikilinkPart(source.path, "untitled")}|${sanitizeWikilinkPart(source.title, "Untitled")}]]`;
}

function sanitizeWikilinkPart(value: string, fallback: string): string {
  const sanitized = value
    .replace(/[\r\n]+/g, " ")
    .replace(/[|[\]]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

  return sanitized || fallback;
}

function normalizePath(path: string): string {
  return path.normalize("NFC").replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\/+|\/+$/g, "");
}
