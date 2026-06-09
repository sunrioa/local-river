import { describe, expect, it, vi } from "vitest";
import { browserGuiVaultStore } from "../src/guiVaultStore";
import type { BrowserDirectoryHandle, BrowserFileHandle } from "../src/browserVaultReader";

describe("browserGuiVaultStore", () => {
  it("reloads a browser Vault handle through the store interface", async () => {
    const taskHandle = fileHandle("task.md", "# Task", vi.fn().mockResolvedValue(undefined), vi.fn().mockResolvedValue(undefined));
    const root = directoryHandle("Vault", [
      ["River", directoryHandle("River", [["Threads", directoryHandle("Threads", [["task.md", taskHandle]])]])]
    ]);

    const index = await browserGuiVaultStore.reloadVault(root);

    expect(index.threads.map((thread) => thread.path)).toEqual(["River/Threads/task.md"]);
  });

  it("creates a task thread through the store interface", async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    const close = vi.fn().mockResolvedValue(undefined);
    const threadsDirectory = directoryHandle("Threads", [], {
      getFileHandle: async (name: string) => {
        expect(name).toMatch(/^2026-\d{2}-\d{2}_store-task\.md$/);
        return fileHandle(name, "", write, close);
      }
    });
    const riverDirectory = directoryHandle("River", [], {
      getDirectoryHandle: async () => threadsDirectory
    });
    const root = directoryHandle("Vault", [], {
      getDirectoryHandle: async () => riverDirectory
    });

    const path = await browserGuiVaultStore.createTaskThread({
      handle: root,
      index: {
        vaultPath: "Vault",
        riverRoot: "River",
        threads: [],
        notes: []
      },
      title: "Store task",
      providerId: "openai",
      model: "gpt-4.1",
      language: "en"
    });

    expect(path).toMatch(/^River\/Threads\/2026-\d{2}-\d{2}_store-task\.md$/);
    expect(write).toHaveBeenCalledWith(expect.stringContaining("# Store task"));
    expect(close).toHaveBeenCalled();
  });
});

function fileHandle(name: string, content: string, write: (value: string) => Promise<void>, close: () => Promise<void>): BrowserFileHandle {
  return {
    kind: "file",
    name,
    getFile: async () => ({ text: async () => content }),
    createWritable: async () => ({ write, close })
  };
}

function directoryHandle(
  name: string,
  entries: Array<[string, BrowserDirectoryHandle | BrowserFileHandle]>,
  methods: Partial<Pick<BrowserDirectoryHandle, "getDirectoryHandle" | "getFileHandle">> = {}
): BrowserDirectoryHandle {
  return {
    kind: "directory",
    name,
    entries: async function* () {
      yield* entries;
    },
    ...methods
  };
}
