import type { SearchableNote } from "../../../src/services/keywordRetriever";
import { parseChannelMarkdownNotes } from "../../../src/core/channels";
import { parseTimelineEvents } from "../../../src/core/timeline";
import type { RiverGuiThreadSummary, RiverGuiVaultIndex } from "./guiVaultAdapter";

export interface BrowserFileHandle {
  kind: "file";
  name: string;
  getFile(): Promise<{ text(): Promise<string> }>;
  createWritable?: () => Promise<BrowserWritableFileStream>;
}

export interface BrowserWritableFileStream {
  write(value: string): Promise<void>;
  close(): Promise<void>;
}

export interface BrowserDirectoryHandle {
  kind: "directory";
  name: string;
  entries(): AsyncIterable<[string, BrowserDirectoryHandle | BrowserFileHandle]>;
  getDirectoryHandle?: (name: string, options?: { create?: boolean }) => Promise<BrowserDirectoryHandle>;
  getFileHandle?: (name: string, options?: { create?: boolean }) => Promise<BrowserFileHandle>;
}

interface LocalPickerWindow extends Window {
  showDirectoryPicker?: (options?: { mode?: "read" | "readwrite" }) => Promise<BrowserDirectoryHandle>;
}

export interface MarkdownFileInput {
  path: string;
  content: string;
  handle?: BrowserFileHandle;
}

const DEFAULT_EXCLUDED_DIRECTORIES = new Set([".obsidian", ".git", "node_modules"]);

export function canPickLocalVault(): boolean {
  return typeof window !== "undefined" && typeof (window as LocalPickerWindow).showDirectoryPicker === "function";
}

export async function pickAndLoadGuiVaultIndex(riverRoot = "River"): Promise<{ handle: BrowserDirectoryHandle; index: RiverGuiVaultIndex }> {
  const picker = typeof window !== "undefined" ? (window as LocalPickerWindow).showDirectoryPicker : undefined;
  if (!picker) {
    throw new Error("Local Vault folder picking is not supported by this browser.");
  }

  const handle = await picker({ mode: "readwrite" });
  return {
    handle,
    index: await loadGuiVaultIndexFromDirectoryHandle(handle, riverRoot)
  };
}

export async function loadGuiVaultIndexFromDirectoryHandle(handle: BrowserDirectoryHandle, riverRoot = "River"): Promise<RiverGuiVaultIndex> {
  const files = await readMarkdownFiles(handle);
  const index = buildGuiVaultIndexFromMarkdownFiles({
    vaultPath: handle.name,
    riverRoot,
    files
  });

  return {
    ...index,
    actionIndexWriter: index.actionIndexWriter ?? createActionIndexWriter(handle, index.riverRoot)
  };
}

export function buildGuiVaultIndexFromMarkdownFiles(input: {
  vaultPath: string;
  riverRoot?: string;
  files: MarkdownFileInput[];
}): RiverGuiVaultIndex {
  const riverRoot = normalizePath(input.riverRoot ?? "River");
  const notes: SearchableNote[] = input.files
    .map((file) => ({
      path: normalizePath(file.path),
      title: extractMarkdownTitle(file.content) ?? stripMarkdownExtension(file.path.split("/").pop() ?? file.path),
      content: file.content
    }))
    .sort((a, b) => a.path.localeCompare(b.path));
  const threadPrefix = `${riverRoot}/Threads/`;
  const openActionsPath = `${riverRoot}/Actions/open.md`;
  const channels = parseChannelMarkdownNotes(notes.map((note) => ({ path: note.path, content: note.content })), riverRoot);
  const threads: RiverGuiThreadSummary[] = notes
    .filter((note) => note.path.startsWith(threadPrefix))
    .map((note) => ({
      path: note.path,
      title: note.title,
      basename: stripMarkdownExtension(note.path.split("/").pop() ?? note.path),
      content: note.content,
      channelId: extractFrontmatterValue(note.content, "channel") ?? "default",
      timelineEvents: parseTimelineEvents(note.content)
    }))
    .sort((a, b) => b.path.localeCompare(a.path));
  const threadWriters = Object.fromEntries(
    input.files
      .map((file) => ({ path: normalizePath(file.path), handle: file.handle }))
      .filter((file): file is { path: string; handle: BrowserFileHandle } => file.path.startsWith(threadPrefix) && !!file.handle?.createWritable)
      .map((file) => [
        file.path,
        {
          writeMarkdown: (markdown: string) => writeMarkdownFile(file.handle, markdown)
        }
      ])
  );
  const actionFile = input.files
    .map((file) => ({ path: normalizePath(file.path), handle: file.handle }))
    .find((file): file is { path: string; handle: BrowserFileHandle } => file.path === openActionsPath && !!file.handle?.createWritable);

  return {
    vaultPath: input.vaultPath,
    riverRoot,
    channels,
    threads,
    notes,
    ...(Object.keys(threadWriters).length > 0 ? { threadWriters } : {}),
    ...(actionFile ? { actionIndexWriter: { writeMarkdown: (markdown: string) => writeMarkdownFile(actionFile.handle, markdown) } } : {})
  };
}

async function readMarkdownFiles(root: BrowserDirectoryHandle): Promise<MarkdownFileInput[]> {
  const files: MarkdownFileInput[] = [];
  await walkDirectory(root, "", files);
  return files;
}

async function walkDirectory(directory: BrowserDirectoryHandle, prefix: string, files: MarkdownFileInput[]): Promise<void> {
  for await (const [name, handle] of directory.entries()) {
    if (handle.kind === "directory") {
      if (!DEFAULT_EXCLUDED_DIRECTORIES.has(name)) {
        await walkDirectory(handle, joinVaultPath(prefix, name), files);
      }
      continue;
    }

    if (handle.kind === "file" && name.toLowerCase().endsWith(".md")) {
      const file = await handle.getFile();
      files.push({
        path: joinVaultPath(prefix, name),
        content: await file.text(),
        handle
      });
    }
  }
}

export async function writeMarkdownFile(handle: BrowserFileHandle, markdown: string): Promise<void> {
  if (!handle.createWritable) {
    throw new Error(`File is not writable: ${handle.name}`);
  }

  const writable = await handle.createWritable();
  await writable.write(markdown);
  await writable.close();
}

function createActionIndexWriter(root: BrowserDirectoryHandle, riverRoot: string): RiverGuiVaultIndex["actionIndexWriter"] {
  if (!root.getDirectoryHandle) {
    return undefined;
  }

  return {
    writeMarkdown: async (markdown: string) => {
      const actionsDirectory = await ensureDirectoryPath(root, `${riverRoot}/Actions`);
      if (!actionsDirectory.getFileHandle) {
        throw new Error("Directory handle cannot create files.");
      }

      const file = await actionsDirectory.getFileHandle("open.md", { create: true });
      await writeMarkdownFile(file, markdown);
    }
  };
}

export async function ensureDirectoryPath(root: BrowserDirectoryHandle, path: string): Promise<BrowserDirectoryHandle> {
  let current = root;
  for (const segment of path.split("/").filter(Boolean)) {
    if (!current.getDirectoryHandle) {
      throw new Error(`Directory handle cannot create folder: ${segment}`);
    }
    current = await current.getDirectoryHandle(segment, { create: true });
  }

  return current;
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

function joinVaultPath(prefix: string, name: string): string {
  return prefix.length > 0 ? `${prefix}/${name}` : name;
}
