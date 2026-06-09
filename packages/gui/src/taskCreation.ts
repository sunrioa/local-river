import { createTaskThreadMarkdown } from "../../../src/markdown/taskThreadMarkdown";
import type { RiverLanguage } from "../../../src/types";
import { ensureDirectoryPath, writeMarkdownFile, type BrowserDirectoryHandle } from "./browserVaultReader";
import type { RiverGuiVaultIndex } from "./guiVaultAdapter";

export interface CreateGuiTaskThreadInput {
  vaultHandle: BrowserDirectoryHandle;
  index: RiverGuiVaultIndex;
  title: string;
  providerId: string;
  model: string;
  language: RiverLanguage;
  now?: Date;
}

export async function createGuiTaskThread(input: CreateGuiTaskThreadInput): Promise<string> {
  const title = input.title.trim();
  if (!title) {
    throw new Error("Task title is required.");
  }

  const threadsDirectory = await ensureDirectoryPath(input.vaultHandle, `${input.index.riverRoot}/Threads`);
  if (!threadsDirectory.getFileHandle) {
    throw new Error("Directory handle cannot create Markdown files.");
  }

  const now = input.now ?? new Date();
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

    const file = await threadsDirectory.getFileHandle(basename, { create: true });
    await writeMarkdownFile(file, markdown);
    return path;
  }

  throw new Error("Could not find an available task thread filename.");
}

function slugifyTaskTitle(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}
