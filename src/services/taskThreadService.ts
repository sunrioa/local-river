import { appendRiverTurn, createTaskThreadMarkdown } from "../markdown/taskThreadMarkdown";
import { buildRiverPaths, slugifyTitle } from "../vault/riverPaths";
import type { RiverLanguage, RiverTurn } from "../types";
import type { RiverVault } from "../vault/RiverVault";

export class TaskThreadService {
  constructor(
    private readonly vault: RiverVault,
    private readonly riverRoot: string
  ) {}

  async createTask(
    title: string,
    providerId: string,
    model: string,
    date: string,
    language: RiverLanguage = "zh-CN",
    channelId = "default"
  ): Promise<string> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error("Task date must use YYYY-MM-DD format");
    }

    const paths = buildRiverPaths(this.riverRoot);
    await this.ensureFolderPath(paths.root);
    await this.vault.ensureFolder(paths.threads);

    const slug = slugifyTitle(title) || "untitled-task";
    const markdown = createTaskThreadMarkdown(
      {
        title,
        status: "active",
        providerId,
        model,
        created: date,
        updated: date,
        channelId
      },
      language
    );
    return this.createAtAvailableThreadPath(paths.threads, date, slug, markdown);
  }

  async appendTurn(path: string, turn: RiverTurn, language?: RiverLanguage): Promise<void> {
    await this.vault.process(path, (content) => appendRiverTurn(content, turn, language));
  }

  private async ensureFolderPath(path: string): Promise<void> {
    const segments = path.split("/").filter(Boolean);
    for (let index = 0; index < segments.length; index += 1) {
      await this.vault.ensureFolder(segments.slice(0, index + 1).join("/"));
    }
  }

  private async createAtAvailableThreadPath(threadsPath: string, date: string, slug: string, markdown: string): Promise<string> {
    const firstPath = this.threadPath(threadsPath, date, slug);
    if (await this.tryCreate(firstPath, markdown)) {
      return firstPath;
    }
    for (let suffix = 2; ; suffix += 1) {
      const path = this.threadPath(threadsPath, date, `${slug}-${suffix}`);
      if (await this.tryCreate(path, markdown)) {
        return path;
      }
    }
  }

  private async tryCreate(path: string, markdown: string): Promise<boolean> {
    if (this.vault.exists(path)) {
      return false;
    }
    try {
      await this.vault.create(path, markdown);
      return true;
    } catch (error) {
      if (this.isPathCollision(error)) {
        return false;
      }
      throw error;
    }
  }

  private threadPath(threadsPath: string, date: string, slug: string): string {
    return `${threadsPath}/${date}_${slug}.md`;
  }

  private isPathCollision(error: unknown): boolean {
    return error instanceof Error && /already exists|exists at/i.test(error.message);
  }
}
