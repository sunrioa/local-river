import { describe, expect, it, vi } from "vitest";
import { loadGuiVaultIndexFromDirectoryHandle, type BrowserDirectoryHandle, type BrowserFileHandle } from "../src/browserVaultReader";

describe("loadGuiVaultIndexFromDirectoryHandle", () => {
  it("attaches writable thread handles for River task threads", async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    const close = vi.fn().mockResolvedValue(undefined);
    const threadHandle = fileHandle("task.md", "# Task", write, close);
    const root = directoryHandle("Vault", [
      ["River", directoryHandle("River", [["Threads", directoryHandle("Threads", [["task.md", threadHandle]])]])]
    ]);

    const index = await loadGuiVaultIndexFromDirectoryHandle(root);

    await index.threadWriters?.["River/Threads/task.md"]?.writeMarkdown("# Updated");
    expect(index.threads.map((thread) => thread.path)).toEqual(["River/Threads/task.md"]);
    expect(write).toHaveBeenCalledWith("# Updated");
    expect(close).toHaveBeenCalled();
  });

  it("attaches an action index writer that can create River/Actions/open.md", async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    const close = vi.fn().mockResolvedValue(undefined);
    const openActionsHandle = fileHandle("open.md", "", write, close);
    const taskHandle = fileHandle("task.md", "# Task", vi.fn().mockResolvedValue(undefined), vi.fn().mockResolvedValue(undefined));
    const actionsDirectory = directoryHandle("Actions", [], {
      getFileHandle: async (name: string, options?: { create?: boolean }) => {
        expect(name).toBe("open.md");
        expect(options?.create).toBe(true);
        return openActionsHandle;
      }
    });
    const threadsDirectory = directoryHandle("Threads", [["task.md", taskHandle]]);
    const riverDirectory = directoryHandle("River", [["Threads", threadsDirectory]], {
      getDirectoryHandle: async (name: string, options?: { create?: boolean }) => {
        expect(name).toBe("Actions");
        expect(options?.create).toBe(true);
        return actionsDirectory;
      }
    });
    const root = directoryHandle("Vault", [["River", riverDirectory]], {
      getDirectoryHandle: async (name: string, options?: { create?: boolean }) => {
        expect(name).toBe("River");
        expect(options?.create).toBe(true);
        return riverDirectory;
      }
    });

    const index = await loadGuiVaultIndexFromDirectoryHandle(root);
    await index.actionIndexWriter?.writeMarkdown("# Open Actions");

    expect(write).toHaveBeenCalledWith("# Open Actions");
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
