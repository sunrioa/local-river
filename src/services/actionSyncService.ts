import { normalizePath, type TFile } from "obsidian";
import { extractOpenActions } from "../markdown/taskThreadMarkdown";
import type { RiverLanguage } from "../types";
import { buildRiverPaths } from "../vault/riverPaths";
import type { RiverVault } from "../vault/RiverVault";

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

export async function syncOpenActions(vault: RiverVault, riverRoot: string, language: RiverLanguage = "zh-CN"): Promise<string> {
  const paths = buildRiverPaths(riverRoot);
  await ensureFolderPath(vault, paths.actions);

  const sources = await readTaskThreadActionSources(vault, paths.threads);
  await vault.write(paths.openActions, syncOpenActionsMarkdown(sources, language));

  return paths.openActions;
}

export function isTaskThreadMarkdownPath(path: string, riverRoot: string): boolean {
  const paths = buildRiverPaths(riverRoot);
  const normalizedPath = normalizePath(path);
  return normalizedPath.startsWith(`${paths.threads}/`) && normalizedPath.endsWith(".md");
}

function formatSourceLink(source: ThreadActionSource): string {
  return `[[${sanitizeWikilinkPart(source.path, "untitled")}|${sanitizeWikilinkPart(source.title, "Untitled")}]]`;
}

async function readTaskThreadActionSources(vault: RiverVault, threadsPath: string): Promise<ThreadActionSource[]> {
  const sources: ThreadActionSource[] = [];
  for (const file of vault.listMarkdownFiles().filter((candidate) => isMarkdownFileInFolder(candidate, threadsPath))) {
    const markdown = await vault.read(file.path);
    sources.push({
      path: file.path,
      title: extractMarkdownTitle(markdown) || file.basename || file.name || file.path,
      markdown
    });
  }
  return sources;
}

function isMarkdownFileInFolder(file: TFile, folderPath: string): boolean {
  const normalizedPath = normalizePath(file.path);
  return normalizedPath.startsWith(`${folderPath}/`) && normalizedPath.endsWith(".md");
}

async function ensureFolderPath(vault: RiverVault, path: string): Promise<void> {
  const segments = path.split("/").filter(Boolean);
  for (let index = 0; index < segments.length; index += 1) {
    await vault.ensureFolder(segments.slice(0, index + 1).join("/"));
  }
}

function extractMarkdownTitle(markdown: string): string | undefined {
  const match = /^#\s+(.+?)\s*$/m.exec(markdown);
  return match?.[1]?.trim();
}

function sanitizeWikilinkPart(value: string, fallback: string): string {
  const sanitized = value
    .replace(/[\r\n]+/g, " ")
    .replace(/[|[\]]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

  return sanitized || fallback;
}
