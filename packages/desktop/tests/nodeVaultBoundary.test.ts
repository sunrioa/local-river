import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, expect, it, vi } from "vitest";
import { NodeVaultBoundary } from "../src/nodeVaultBoundary";

describe("NodeVaultBoundary", () => {
  it("loads Markdown threads and writes thread/action Markdown through the desktop boundary", async () => {
    const vaultPath = await mkdtemp(join(tmpdir(), "river-desktop-vault-"));
    await writeFile(join(vaultPath, "note.md"), "# Note\n\nProvider context", "utf8");
    await mkdir(join(vaultPath, "River", "Threads"), { recursive: true });
    await writeFile(join(vaultPath, "River", "Threads", "task.md"), "# Task\n\n## Actions\n\n- [ ] Follow up\n", {
      encoding: "utf8"
    });
    const boundary = new NodeVaultBoundary({ defaultVaultPath: vaultPath });

    const session = await boundary.pickVault();

    expect(session.handle).toBe(vaultPath);
    expect(session.index.threads.map((thread) => thread.path)).toEqual(["River/Threads/task.md"]);
    expect(session.index.notes.map((note) => note.path)).toContain("note.md");

    await session.index.threadWriters?.["River/Threads/task.md"]?.writeMarkdown("# Updated Task");
    await session.index.actionIndexWriter?.writeMarkdown("# Open Actions");

    expect(await readFile(join(vaultPath, "River", "Threads", "task.md"), "utf8")).toBe("# Updated Task");
    expect(await readFile(join(vaultPath, "River", "Actions", "open.md"), "utf8")).toBe("# Open Actions");
  });

  it("creates task thread Markdown directly on disk", async () => {
    const vaultPath = await mkdtemp(join(tmpdir(), "river-desktop-create-"));
    const boundary = new NodeVaultBoundary({ defaultVaultPath: vaultPath });
    const session = await boundary.pickVault();

    const path = await boundary.createTaskThread({
      handle: session.handle,
      index: session.index,
      title: "Desktop task",
      providerId: "openai",
      model: "gpt-4.1",
      language: "en"
    });

    expect(path).toMatch(/^River\/Threads\/2026-\d{2}-\d{2}_desktop-task\.md$/);
    const markdown = await readFile(join(vaultPath, ...path.split("/")), "utf8");
    expect(markdown).toContain("# Desktop task");
    expect(markdown).toContain("provider: openai");
    expect(markdown).toContain("## Current Goal");
  });

  it("requires a configured Vault path before picking", async () => {
    const boundary = new NodeVaultBoundary();

    await expect(boundary.pickVault()).rejects.toThrow("Desktop Vault path is not configured.");
  });

  it("can pick a Vault path from desktop settings", async () => {
    const vaultPath = await mkdtemp(join(tmpdir(), "river-desktop-settings-vault-"));
    await writeFile(join(vaultPath, "note.md"), "# Note", "utf8");
    const boundary = new NodeVaultBoundary({
      settings: {
        read: vi.fn(async () => ({ bridgeUrl: "http://127.0.0.1:8787", vaultPath })),
        write: vi.fn(async (settings) => settings)
      }
    });

    const session = await boundary.pickVault();

    expect(session.handle).toBe(vaultPath);
    expect(session.index.notes.map((note) => note.path)).toContain("note.md");
  });
});
