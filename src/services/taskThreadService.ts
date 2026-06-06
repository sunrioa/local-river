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
    const paths = buildRiverPaths(this.riverRoot);
    await this.vault.ensureFolder(paths.root);
    await this.vault.ensureFolder(paths.threads);
    const path = `${paths.threads}/${date}_${slugifyTitle(title)}.md`;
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
}
