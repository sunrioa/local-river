import type { RiverTurn } from "../types";
import { appendRiverTurn, createTaskThreadMarkdown } from "../markdown/taskThreadMarkdown";
import { buildRiverPaths, slugifyTitle } from "../vault/riverPaths";
import type { RiverVault } from "../vault/RiverVault";

export class TaskThreadService {
  constructor(
    private readonly vault: RiverVault,
    private readonly riverRoot: string
  ) {}

  async createTask(title: string, providerId: string, model: string, date: string): Promise<string> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error("Task date must use YYYY-MM-DD format");
    }

    const paths = buildRiverPaths(this.riverRoot);
    await this.ensureFolderPath(paths.root);
    await this.vault.ensureFolder(paths.threads);

    const slug = slugifyTitle(title) || "untitled-task";
    const path = this.nextAvailableThreadPath(paths.threads, date, slug);
    const markdown = createTaskThreadMarkdown({
      title,
      status: "active",
      providerId,
      model,
      created: date,
      updated: date
    });
    await this.vault.write(path, markdown);
    return path;
  }

  async appendTurn(path: string, turn: RiverTurn): Promise<void> {
    await this.vault.process(path, (content) => appendRiverTurn(content, turn));
  }

  private async ensureFolderPath(path: string): Promise<void> {
    const segments = path.split("/").filter(Boolean);
    for (let index = 0; index < segments.length; index += 1) {
      await this.vault.ensureFolder(segments.slice(0, index + 1).join("/"));
    }
  }

  private nextAvailableThreadPath(threadsPath: string, date: string, slug: string): string {
    const firstPath = `${threadsPath}/${date}_${slug}.md`;
    if (!this.vault.exists(firstPath)) {
      return firstPath;
    }

    for (let suffix = 2; ; suffix += 1) {
      const path = `${threadsPath}/${date}_${slug}-${suffix}.md`;
      if (!this.vault.exists(path)) {
        return path;
      }
    }
  }
}
