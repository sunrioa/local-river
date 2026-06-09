import { readdir, readFile, stat } from "node:fs/promises";
import { basename, extname, join, relative, resolve, sep } from "node:path";
import { parseChannelMarkdownNotes } from "../../../src/core/channels";
import type { RiverChannel } from "../../../src/core/schema/channel";
import type { RiverThreadTimelineEvent } from "../../../src/core/schema/timeline";
import { parseTimelineEvents } from "../../../src/core/timeline";
import type { SearchableNote } from "../../../src/services/keywordRetriever";

export interface RiverTuiThreadSummary {
  path: string;
  title: string;
  basename: string;
  content: string;
  channelId?: string;
  timelineEvents?: RiverThreadTimelineEvent[];
}

export interface RiverTuiVaultIndex {
  vaultPath: string;
  riverRoot: string;
  channels?: RiverChannel[];
  threads: RiverTuiThreadSummary[];
  notes: SearchableNote[];
}

export interface LoadVaultIndexOptions {
  vaultPath: string;
  riverRoot?: string;
  excludedDirectories?: string[];
}

const DEFAULT_EXCLUDED_DIRECTORIES = new Set([".obsidian", ".git", "node_modules"]);

export async function loadVaultIndex(options: LoadVaultIndexOptions): Promise<RiverTuiVaultIndex> {
  const vaultPath = resolve(options.vaultPath);
  const riverRoot = normalizePath(options.riverRoot ?? "River");
  const excludedDirectories = new Set([...DEFAULT_EXCLUDED_DIRECTORIES, ...(options.excludedDirectories ?? [])]);
  const markdownFiles = await listMarkdownFiles(vaultPath, vaultPath, excludedDirectories);
  const notes = await Promise.all(
    markdownFiles.map(async (path) => {
      const absolutePath = join(vaultPath, path);
      const content = await readFile(absolutePath, "utf8");
      return {
        path,
        title: extractMarkdownTitle(content) ?? stripMarkdownExtension(basename(path)),
        content
      };
    })
  );
  const threadPrefix = `${riverRoot}/Threads/`;
  const channels = parseChannelMarkdownNotes(notes.map((note) => ({ path: note.path, content: note.content })), riverRoot);
  const threads = notes
    .filter((note) => note.path.startsWith(threadPrefix))
    .map((note) => ({
      path: note.path,
      title: note.title,
      basename: stripMarkdownExtension(basename(note.path)),
      content: note.content,
      channelId: extractFrontmatterValue(note.content, "channel") ?? "default",
      timelineEvents: parseTimelineEvents(note.content)
    }))
    .sort((a, b) => b.path.localeCompare(a.path));

  return {
    vaultPath,
    riverRoot,
    channels,
    threads,
    notes
  };
}

async function listMarkdownFiles(root: string, directory: string, excludedDirectories: Set<string>): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!excludedDirectories.has(entry.name)) {
        files.push(...(await listMarkdownFiles(root, join(directory, entry.name), excludedDirectories)));
      }
      continue;
    }

    if (entry.isFile() && extname(entry.name).toLowerCase() === ".md") {
      const absolutePath = join(directory, entry.name);
      const fileStat = await stat(absolutePath);
      if (fileStat.isFile()) {
        files.push(toVaultPath(relative(root, absolutePath)));
      }
    }
  }

  return files.sort((a, b) => a.localeCompare(b));
}

function extractMarkdownTitle(markdown: string): string | undefined {
  return /^#\s+(.+?)\s*$/m.exec(markdown)?.[1]?.trim();
}

function extractFrontmatterValue(markdown: string, key: string): string | undefined {
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown)?.[1];
  const source = frontmatter ?? markdown;
  return new RegExp(`^\\s*${key}\\s*:\\s*(.+?)\\s*$`, "im").exec(source)?.[1]?.trim();
}

function stripMarkdownExtension(value: string): string {
  return value.replace(/\.md$/i, "");
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
}

function toVaultPath(path: string): string {
  return path.split(sep).join("/");
}
