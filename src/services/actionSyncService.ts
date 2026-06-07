import type { TFile } from "obsidian";
import type { RiverLanguage } from "../types";
import { buildRiverPaths } from "../vault/riverPaths";
import type { RiverVault } from "../vault/RiverVault";
import { isTaskThreadMarkdownPath, syncOpenActionsMarkdown, type ThreadActionSource } from "../core/actions/openActions";

export { isTaskThreadMarkdownPath, syncOpenActionsMarkdown };
export type { ThreadActionSource };

export async function syncOpenActions(vault: RiverVault, riverRoot: string, language: RiverLanguage = "zh-CN"): Promise<string> {
  const paths = buildRiverPaths(riverRoot);
  await ensureFolderPath(vault, paths.actions);

  const sources = await readTaskThreadActionSources(vault, paths.threads);
  await vault.write(paths.openActions, syncOpenActionsMarkdown(sources, language));

  return paths.openActions;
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

function normalizePath(path: string): string {
  return path.normalize("NFC").replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\/+|\/+$/g, "");
}
