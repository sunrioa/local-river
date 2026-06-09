import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import {
  createApprovedPattern,
  createApprovedPatternMarkdown,
  parseApprovedPatternMarkdownNotes,
  slugifyPatternTitle,
  type CreateApprovedPatternInput,
  type RiverApprovedPattern
} from "../../../src/core/patterns/approvedPatterns";
import {
  createPatternCandidatesMarkdown,
  extractPatternCandidatesFromThread,
  type RiverPatternCandidate
} from "../../../src/core/patterns/patternCandidates";

export interface BridgePatternStore {
  listApproved(): Promise<RiverApprovedPattern[]>;
  listCandidates(): Promise<RiverPatternCandidate[]>;
  approve(input: CreateApprovedPatternInput): Promise<RiverApprovedPattern>;
}

export interface MarkdownBridgePatternStoreOptions {
  vaultPath: string;
  riverRoot?: string;
}

export class MarkdownBridgePatternStore implements BridgePatternStore {
  private readonly vaultPath: string;
  private readonly riverRoot: string;

  constructor(options: MarkdownBridgePatternStoreOptions) {
    this.vaultPath = options.vaultPath;
    this.riverRoot = options.riverRoot ?? "River";
  }

  async listApproved(): Promise<RiverApprovedPattern[]> {
    let entries: string[];
    try {
      entries = await readdir(this.approvedDirectory());
    } catch (error) {
      if (isMissingFile(error)) {
        return [];
      }
      throw error;
    }

    const notes = await Promise.all(
      entries
        .filter((entry) => entry.toLowerCase().endsWith(".md"))
        .map(async (entry) => ({
          path: `${this.riverRoot}/Patterns/approved/${entry}`,
          content: await readFile(join(this.approvedDirectory(), entry), "utf8")
        }))
    );
    return parseApprovedPatternMarkdownNotes(notes, this.riverRoot);
  }

  async listCandidates(): Promise<RiverPatternCandidate[]> {
    let entries: string[];
    try {
      entries = await readdir(this.threadDirectory());
    } catch (error) {
      if (isMissingFile(error)) {
        return [];
      }
      throw error;
    }

    const candidates = (
      await Promise.all(
        entries
          .filter((entry) => entry.toLowerCase().endsWith(".md"))
          .map(async (entry) => {
            const path = `${this.riverRoot}/Threads/${entry}`;
            const markdown = await readFile(join(this.threadDirectory(), entry), "utf8");
            return extractPatternCandidatesFromThread({
              path,
              title: extractMarkdownTitle(markdown) ?? entry.replace(/\.md$/i, ""),
              markdown
            });
          })
      )
    ).flat();

    await this.writeCandidateIndex(candidates);
    return candidates;
  }

  async approve(input: CreateApprovedPatternInput): Promise<RiverApprovedPattern> {
    const pattern = createApprovedPattern(input);
    const path = await this.nextApprovedPath(pattern.title);
    const relativePath = `${this.riverRoot}/Patterns/approved/${path.split(/[\\/]/).pop() ?? `${pattern.id}.md`}`;
    const persisted = { ...pattern, path: relativePath };
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, createApprovedPatternMarkdown(persisted), "utf8");
    return persisted;
  }

  private async writeCandidateIndex(candidates: RiverPatternCandidate[]): Promise<void> {
    const path = join(this.vaultPath, ...`${this.riverRoot}/Patterns/candidates/open.md`.split("/").filter(Boolean));
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, createPatternCandidatesMarkdown(candidates), "utf8");
  }

  private async nextApprovedPath(title: string): Promise<string> {
    const slug = slugifyPatternTitle(title);
    for (let index = 0; index < 100; index += 1) {
      const basename = index === 0 ? `${slug}.md` : `${slug}-${index + 1}.md`;
      const path = join(this.approvedDirectory(), basename);
      try {
        await readFile(path, "utf8");
      } catch (error) {
        if (isMissingFile(error)) {
          return path;
        }
        throw error;
      }
    }
    throw new Error(`Could not allocate approved pattern file for: ${title}`);
  }

  private approvedDirectory(): string {
    return join(this.vaultPath, ...`${this.riverRoot}/Patterns/approved`.split("/").filter(Boolean));
  }

  private threadDirectory(): string {
    return join(this.vaultPath, ...`${this.riverRoot}/Threads`.split("/").filter(Boolean));
  }
}

export class NoopBridgePatternStore implements BridgePatternStore {
  async listApproved(): Promise<RiverApprovedPattern[]> {
    return [];
  }

  async listCandidates(): Promise<RiverPatternCandidate[]> {
    return [];
  }

  async approve(input: CreateApprovedPatternInput): Promise<RiverApprovedPattern> {
    return createApprovedPattern(input);
  }
}

function extractMarkdownTitle(markdown: string): string | undefined {
  return /^#\s+(.+?)\s*$/m.exec(markdown)?.[1]?.trim();
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === "ENOENT";
}
