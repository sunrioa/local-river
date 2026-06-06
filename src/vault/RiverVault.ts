import type { TAbstractFile, TFile, Vault } from "obsidian";
import { normalizePath } from "obsidian";

export interface RiverVault {
  ensureFolder(path: string): Promise<void>;
  read(path: string): Promise<string>;
  write(path: string, content: string): Promise<void>;
  create(path: string, content: string): Promise<void>;
  process(path: string, update: (content: string) => string): Promise<void>;
  exists(path: string): boolean;
  listMarkdownFiles(): TFile[];
}

export class ObsidianRiverVault implements RiverVault {
  constructor(private readonly vault: Vault) {}

  async ensureFolder(path: string): Promise<void> {
    const normalized = normalizePath(path);
    const existing = this.vault.getAbstractFileByPath(normalized);
    if (!existing) {
      await this.vault.createFolder(normalized);
      return;
    }
    if (this.isFile(existing)) {
      throw new Error(`Cannot create folder because a file exists at: ${normalized}`);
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
      if (!this.isFile(existing)) {
        throw new Error(`Cannot write file because a folder exists at: ${normalized}`);
      }
      await this.vault.process(existing, () => content);
      return;
    }
    await this.vault.create(normalized, content);
  }

  async create(path: string, content: string): Promise<void> {
    const normalized = normalizePath(path);
    const existing = this.vault.getAbstractFileByPath(normalized);
    if (existing) {
      if (this.isFile(existing)) {
        throw new Error(`Cannot create file because a file already exists at: ${normalized}`);
      }
      throw new Error(`Cannot create file because a folder exists at: ${normalized}`);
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
    if (!file || !this.isFile(file)) {
      throw new Error(`File not found: ${path}`);
    }
    return file;
  }

  private isFile(file: TAbstractFile): file is TFile {
    return "extension" in file;
  }
}
