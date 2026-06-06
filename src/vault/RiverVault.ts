import type { TAbstractFile, TFile, Vault } from "obsidian";
import { normalizePath } from "obsidian";

export interface RiverVault {
  ensureFolder(path: string): Promise<void>;
  read(path: string): Promise<string>;
  write(path: string, content: string): Promise<void>;
  process(path: string, update: (content: string) => string): Promise<void>;
  exists(path: string): boolean;
  listMarkdownFiles(): TFile[];
}

export class ObsidianRiverVault implements RiverVault {
  constructor(private readonly vault: Vault) {}

  async ensureFolder(path: string): Promise<void> {
    const normalized = normalizePath(path);
    if (!this.vault.getAbstractFileByPath(normalized)) {
      await this.vault.createFolder(normalized);
    }
  }

  async read(path: string): Promise<string> {
    const file = this.getFile(path);
    return this.vault.read(file);
  }

  async write(path: string, content: string): Promise<void> {
    const normalized = normalizePath(path);
    const existing = this.vault.getAbstractFileByPath(normalized);
    if (existing) {
      await this.vault.process(existing as TFile, () => content);
      return;
    }
    await this.vault.create(normalized, content);
  }

  async process(path: string, update: (content: string) => string): Promise<void> {
    const file = this.getFile(path);
    await this.vault.process(file, update);
  }

  exists(path: string): boolean {
    return Boolean(this.vault.getAbstractFileByPath(normalizePath(path)));
  }

  listMarkdownFiles(): TFile[] {
    return this.vault.getMarkdownFiles();
  }

  private getFile(path: string): TFile {
    const file: TAbstractFile | null = this.vault.getAbstractFileByPath(normalizePath(path));
    if (!file || !("extension" in file)) {
      throw new Error(`File not found: ${path}`);
    }
    return file as TFile;
  }
}
