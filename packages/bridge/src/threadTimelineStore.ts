import { readFile, writeFile } from "node:fs/promises";
import { isAbsolute, join, normalize } from "node:path";
import { appendTimelineEvent } from "../../../src/markdown/taskThreadMarkdown";
import type { RiverThreadTimelineEvent } from "../../../src/core/schema/timeline";

export interface BridgeThreadTimelineStore {
  append(threadId: string, event: RiverThreadTimelineEvent): Promise<void>;
}

export interface MarkdownBridgeThreadTimelineStoreOptions {
  vaultPath: string;
}

export class MarkdownBridgeThreadTimelineStore implements BridgeThreadTimelineStore {
  private readonly vaultPath: string;

  constructor(options: MarkdownBridgeThreadTimelineStoreOptions) {
    this.vaultPath = normalize(options.vaultPath);
  }

  async append(threadId: string, event: RiverThreadTimelineEvent): Promise<void> {
    const path = this.resolveThreadPath(threadId);
    const markdown = await readFile(path, "utf8");
    await writeFile(path, appendTimelineEvent(markdown, event), "utf8");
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

export class NoopBridgeThreadTimelineStore implements BridgeThreadTimelineStore {
  async append(): Promise<void> {
    // Timeline persistence is optional when the bridge has no Vault path.
  }
}

