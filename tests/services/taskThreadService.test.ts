import type { TFile } from "obsidian";
import { describe, expect, it } from "vitest";
import { TaskThreadService } from "../../src/services/taskThreadService";
import type { RiverVault } from "../../src/vault/RiverVault";

class MemoryVault implements RiverVault {
  files = new Map<string, string>();
  folders: string[] = [];

  async ensureFolder(path: string): Promise<void> {
    this.folders.push(path);
  }

  async read(path: string): Promise<string> {
    return this.files.get(path) ?? "";
  }

  async write(path: string, content: string): Promise<void> {
    this.files.set(path, content);
  }

  async process(path: string, update: (content: string) => string): Promise<void> {
    this.files.set(path, update(this.files.get(path) ?? ""));
  }

  exists(path: string): boolean {
    return this.files.has(path);
  }

  listMarkdownFiles(): TFile[] {
    return [];
  }
}

describe("TaskThreadService", () => {
  it("creates a new task thread in River/Threads", async () => {
    const vault = new MemoryVault();
    const service = new TaskThreadService(vault, "River");

    const path = await service.createTask("Local River MVP", "openai", "gpt-4.1", "2026-06-06");

    expect(path).toBe("River/Threads/2026-06-06_local-river-mvp.md");
    expect(vault.folders).toEqual(["River", "River/Threads"]);
    expect(vault.files.get(path)).toContain("# Local River MVP");
    expect(vault.files.get(path)).toContain("provider: openai");
  });

  it("appends River turns into an existing task", async () => {
    const vault = new MemoryVault();
    const service = new TaskThreadService(vault, "River");
    const path = await service.createTask("Task", "openai", "gpt-4.1", "2026-06-06");

    await service.appendTurn(path, {
      timestamp: "2026-06-06 01:12",
      providerId: "openai",
      model: "gpt-4.1",
      prompt: "Next?",
      response: "Continue.",
      sources: []
    });

    const markdown = vault.files.get(path) ?? "";
    expect(markdown).toContain("### 2026-06-06 01:12");
    expect(markdown).toContain("> Next?");
    expect(markdown).toContain("Continue.");
  });
});
