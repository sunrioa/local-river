import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, normalize } from "node:path";
import {
  createChannelMarkdown,
  createDefaultChannel,
  findChannel,
  parseChannelMarkdownNotes
} from "../../../src/core/channels";
import type { RiverChannel } from "../../../src/core/schema/channel";

export interface BridgeChannelStore {
  list(): Promise<RiverChannel[]>;
  getChannelForThread(threadId: string): Promise<RiverChannel>;
  ensureDefaultChannel(): Promise<RiverChannel>;
}

export interface MarkdownBridgeChannelStoreOptions {
  vaultPath: string;
  riverRoot?: string;
}

export class MarkdownBridgeChannelStore implements BridgeChannelStore {
  private readonly vaultPath: string;
  private readonly riverRoot: string;

  constructor(options: MarkdownBridgeChannelStoreOptions) {
    this.vaultPath = normalize(options.vaultPath);
    this.riverRoot = options.riverRoot ?? "River";
  }

  async list(): Promise<RiverChannel[]> {
    await this.ensureDefaultChannel();
    let entries: string[];
    try {
      entries = await readdir(this.channelDirectory());
    } catch (error) {
      if (isMissingFile(error)) {
        return [createDefaultChannel(new Date(0).toISOString())];
      }
      throw error;
    }

    const notes = await Promise.all(
      entries
        .filter((entry) => entry.toLowerCase().endsWith(".md"))
        .map(async (entry) => ({
          path: `${this.riverRoot}/Channels/${entry}`,
          content: await readFile(join(this.channelDirectory(), entry), "utf8")
        }))
    );
    return parseChannelMarkdownNotes(notes, this.riverRoot);
  }

  async getChannelForThread(threadId: string): Promise<RiverChannel> {
    const channels = await this.list();
    const channelId = await this.readThreadChannelId(threadId);
    return findChannel(channels, channelId);
  }

  async ensureDefaultChannel(): Promise<RiverChannel> {
    const channel = createDefaultChannel(new Date(0).toISOString());
    const defaultPath = join(this.channelDirectory(), "default.md");
    try {
      await readFile(defaultPath, "utf8");
      return channel;
    } catch (error) {
      if (!isMissingFile(error)) {
        throw error;
      }
    }

    await mkdir(dirname(defaultPath), { recursive: true });
    await writeFile(defaultPath, createChannelMarkdown(channel), "utf8");
    return channel;
  }

  private async readThreadChannelId(threadId: string): Promise<string | undefined> {
    try {
      const markdown = await readFile(this.resolveThreadPath(threadId), "utf8");
      return extractFrontmatterValue(markdown, "channel");
    } catch (error) {
      if (isMissingFile(error)) {
        return undefined;
      }
      throw error;
    }
  }

  private channelDirectory(): string {
    return join(this.vaultPath, ...`${this.riverRoot}/Channels`.split("/").filter(Boolean));
  }

  private resolveThreadPath(threadId: string): string {
    const normalizedThreadId = normalize(threadId.replace(/\\/g, "/"));
    if (isAbsolute(normalizedThreadId)) {
      if (!normalizedThreadId.startsWith(this.vaultPath)) {
        throw new Error(`Thread path is outside the configured Vault: ${threadId}`);
      }
      return normalizedThreadId;
    }

    const resolved = normalize(join(this.vaultPath, normalizedThreadId));
    if (!resolved.startsWith(this.vaultPath)) {
      throw new Error(`Thread path is outside the configured Vault: ${threadId}`);
    }
    return resolved;
  }
}

export class NoopBridgeChannelStore implements BridgeChannelStore {
  async list(): Promise<RiverChannel[]> {
    return [createDefaultChannel(new Date(0).toISOString())];
  }

  async getChannelForThread(): Promise<RiverChannel> {
    return createDefaultChannel(new Date(0).toISOString());
  }

  async ensureDefaultChannel(): Promise<RiverChannel> {
    return createDefaultChannel(new Date(0).toISOString());
  }
}

function extractFrontmatterValue(markdown: string, key: string): string | undefined {
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown)?.[1];
  const source = frontmatter ?? markdown;
  return new RegExp(`^\\s*${escapeRegExp(key)}\\s*:\\s*(.+?)\\s*$`, "im").exec(source)?.[1]?.trim();
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === "ENOENT";
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
