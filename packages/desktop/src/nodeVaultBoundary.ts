import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { buildGuiVaultIndexFromMarkdownFiles, type MarkdownFileInput } from "../../gui/src/browserVaultReader";
import type { CreateRiverGuiTaskThreadInput, RiverGuiVaultSession } from "../../gui/src/guiVaultStore";
import type { RiverGuiVaultIndex } from "../../gui/src/guiVaultAdapter";
import { createTaskThreadMarkdown } from "../../../src/markdown/taskThreadMarkdown";
import type { DesktopSettingsBoundary, DesktopVaultBoundary } from "./mainBoundary";

export interface NodeVaultBoundaryOptions {
  defaultVaultPath?: string;
  excludedDirectories?: string[];
  settings?: DesktopSettingsBoundary;
}

const DEFAULT_EXCLUDED_DIRECTORIES = new Set([".obsidian", ".git", "node_modules"]);

export class NodeVaultBoundary implements DesktopVaultBoundary<string> {
  constructor(private readonly options: NodeVaultBoundaryOptions = {}) {}

  async canPickVault(): Promise<boolean> {
    return true;
  }

  async pickVault(riverRoot = "River"): Promise<RiverGuiVaultSession<string>> {
    const configuredVaultPath = await this.resolveConfiguredVaultPath();
    if (!configuredVaultPath) {
      throw new Error("Desktop Vault path is not configured.");
    }

    const handle = resolve(configuredVaultPath);
    return {
      handle,
      index: await this.reloadVault(handle, riverRoot)
    };
  }

  async reloadVault(handle: string, riverRoot = "River"): Promise<RiverGuiVaultIndex> {
    const vaultPath = resolve(handle);
    const excludedDirectories = new Set([...DEFAULT_EXCLUDED_DIRECTORIES, ...(this.options.excludedDirectories ?? [])]);
    const markdownPaths = await listMarkdownFiles(vaultPath, vaultPath, excludedDirectories);
    const files: MarkdownFileInput[] = await Promise.all(
      markdownPaths.map(async (path) => ({
        path,
        content: await readFile(join(vaultPath, fromVaultPath(path)), "utf8")
      }))
    );
    const index = buildGuiVaultIndexFromMarkdownFiles({
      vaultPath,
      riverRoot,
      files
    });

    return {
      ...index,
      threadWriters: Object.fromEntries(
        index.threads.map((thread) => [
          thread.path,
          {
            writeMarkdown: (markdown: string) => writeVaultMarkdown(vaultPath, thread.path, markdown)
          }
        ])
      ),
      actionIndexWriter: {
        writeMarkdown: (markdown: string) => writeVaultMarkdown(vaultPath, `${index.riverRoot}/Actions/open.md`, markdown)
      }
    };
  }

  async createTaskThread(input: CreateRiverGuiTaskThreadInput<string>): Promise<string> {
    const title = input.title.trim();
    if (!title) {
      throw new Error("Task title is required.");
    }

    const vaultPath = resolve(input.handle);
    const now = new Date();
    const date = now.toISOString().slice(0, 10);
    const slug = slugifyTaskTitle(title) || "untitled-task";
    const existingPaths = new Set(input.index.threads.map((thread) => thread.path));
    const markdown = createTaskThreadMarkdown(
      {
        title,
        status: "active",
        providerId: input.providerId,
        model: input.model,
        created: date,
        updated: date
      },
      input.language
    );

    for (let suffix = 0; suffix < 100; suffix += 1) {
      const basename = suffix === 0 ? `${date}_${slug}.md` : `${date}_${slug}-${suffix + 1}.md`;
      const path = `${input.index.riverRoot}/Threads/${basename}`;
      if (existingPaths.has(path)) {
        continue;
      }

      await writeVaultMarkdown(vaultPath, path, markdown);
      return path;
    }

    throw new Error("Could not find an available task thread filename.");
  }

  private async resolveConfiguredVaultPath(): Promise<string | undefined> {
    if (this.options.defaultVaultPath?.trim()) {
      return this.options.defaultVaultPath;
    }

    const settings = await this.options.settings?.read();
    return settings?.vaultPath;
  }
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

async function writeVaultMarkdown(vaultPath: string, path: string, markdown: string): Promise<void> {
  const absolutePath = join(vaultPath, fromVaultPath(path));
  await mkdir(dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, markdown, "utf8");
}

function slugifyTaskTitle(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

function toVaultPath(path: string): string {
  return path.split(sep).join("/");
}

function fromVaultPath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").split("/").join(sep);
}
