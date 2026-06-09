import { describe, expect, it, vi } from "vitest";
import { createGuiTaskThread } from "../src/taskCreation";
import type { BrowserDirectoryHandle, BrowserFileHandle } from "../src/browserVaultReader";
import type { RiverGuiVaultIndex } from "../src/guiVaultAdapter";

describe("createGuiTaskThread", () => {
  it("creates a Markdown task thread from the GUI Vault handle", async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    const close = vi.fn().mockResolvedValue(undefined);
    const threadsDirectory = directoryHandle("Threads", [], {
      getFileHandle: async (name: string, options?: { create?: boolean }) => {
        expect(name).toBe("2026-06-07_provider-routing.md");
        expect(options?.create).toBe(true);
        return fileHandle(name, write, close);
      }
    });
    const root = vaultRoot(threadsDirectory);

    const path = await createGuiTaskThread({
      vaultHandle: root,
      index: emptyIndex(),
      title: "Provider Routing",
      providerId: "openai",
      model: "gpt-4.1",
      language: "zh-CN",
      now: new Date("2026-06-07T10:00:00.000Z")
    });

    expect(path).toBe("River/Threads/2026-06-07_provider-routing.md");
    expect(write).toHaveBeenCalledWith(expect.stringContaining("# Provider Routing"));
    expect(write).toHaveBeenCalledWith(expect.stringContaining("provider: openai"));
    expect(write).toHaveBeenCalledWith(expect.stringContaining("model: gpt-4.1"));
    expect(write).toHaveBeenCalledWith(expect.stringContaining("## 当前目标"));
    expect(close).toHaveBeenCalled();
  });

  it("uses the next available suffix when a same-day task path already exists", async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    const close = vi.fn().mockResolvedValue(undefined);
    const threadsDirectory = directoryHandle("Threads", [], {
      getFileHandle: async (name: string) => {
        expect(name).toBe("2026-06-07_provider-routing-2.md");
        return fileHandle(name, write, close);
      }
    });
    const index = {
      ...emptyIndex(),
      threads: [
        {
          path: "River/Threads/2026-06-07_provider-routing.md",
          title: "Provider Routing",
          basename: "2026-06-07_provider-routing",
          content: "# Provider Routing"
        }
      ]
    };

    const path = await createGuiTaskThread({
      vaultHandle: vaultRoot(threadsDirectory),
      index,
      title: "Provider Routing",
      providerId: "openai",
      model: "gpt-4.1",
      language: "en",
      now: new Date("2026-06-07T10:00:00.000Z")
    });

    expect(path).toBe("River/Threads/2026-06-07_provider-routing-2.md");
  });
});

function emptyIndex(): RiverGuiVaultIndex {
  return {
    vaultPath: "Vault",
    riverRoot: "River",
    threads: [],
    notes: []
  };
}

function vaultRoot(threadsDirectory: BrowserDirectoryHandle): BrowserDirectoryHandle {
  const riverDirectory = directoryHandle("River", [], {
    getDirectoryHandle: async (name: string, options?: { create?: boolean }) => {
      expect(name).toBe("Threads");
      expect(options?.create).toBe(true);
      return threadsDirectory;
    }
  });

  return directoryHandle("Vault", [], {
    getDirectoryHandle: async (name: string, options?: { create?: boolean }) => {
      expect(name).toBe("River");
      expect(options?.create).toBe(true);
      return riverDirectory;
    }
  });
}

function fileHandle(name: string, write: (value: string) => Promise<void>, close: () => Promise<void>): BrowserFileHandle {
  return {
    kind: "file",
    name,
    getFile: async () => ({ text: async () => "" }),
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
