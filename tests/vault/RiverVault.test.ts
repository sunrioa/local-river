import type { TAbstractFile, TFile, TFolder, Vault } from "obsidian";
import { describe, expect, it, vi } from "vitest";
import { ObsidianRiverVault } from "../../src/vault/RiverVault";

function createFile(path: string): TFile {
  const name = path.split("/").pop() ?? path;
  const [basename, extension = ""] = name.split(".");
  return { path, name, basename, extension } as unknown as TFile;
}

function createFolder(path: string): TFolder {
  const name = path.split("/").pop() ?? path;
  return { path, name } as unknown as TFolder;
}

function createVault(existing: TAbstractFile | null): Vault {
  return {
    getAbstractFileByPath: vi.fn(() => existing),
    createFolder: vi.fn(async (path: string) => createFolder(path)),
    create: vi.fn(async (path: string) => createFile(path)),
    read: vi.fn(async () => ""),
    process: vi.fn(async (_file: TFile, update: (content: string) => string) => update("")),
    getMarkdownFiles: vi.fn(() => [])
  } as unknown as Vault;
}

describe("ObsidianRiverVault", () => {
  it("throws when ensuring a folder path occupied by a file", async () => {
    const vault = createVault(createFile("River"));
    const riverVault = new ObsidianRiverVault(vault);

    await expect(riverVault.ensureFolder("River")).rejects.toThrow("Cannot create folder because a file exists at: River");
    expect(vault.createFolder).not.toHaveBeenCalled();
  });

  it("throws when writing to a path occupied by a folder", async () => {
    const vault = createVault(createFolder("River/Threads/task.md"));
    const riverVault = new ObsidianRiverVault(vault);

    await expect(riverVault.write("River/Threads/task.md", "content")).rejects.toThrow(
      "Cannot write file because a folder exists at: River/Threads/task.md"
    );
    expect(vault.process).not.toHaveBeenCalled();
  });

  it("creates a file without overwriting an existing path", async () => {
    const vault = createVault(null);
    const riverVault = new ObsidianRiverVault(vault);

    await riverVault.create("River/Threads/task.md", "content");

    expect(vault.create).toHaveBeenCalledWith("River/Threads/task.md", "content");
    expect(vault.process).not.toHaveBeenCalled();
  });

  it("throws when create-only targets an existing file", async () => {
    const vault = createVault(createFile("River/Threads/task.md"));
    const riverVault = new ObsidianRiverVault(vault);

    await expect(riverVault.create("River/Threads/task.md", "content")).rejects.toThrow(
      "Cannot create file because a file already exists at: River/Threads/task.md"
    );
    expect(vault.create).not.toHaveBeenCalled();
    expect(vault.process).not.toHaveBeenCalled();
  });
});
