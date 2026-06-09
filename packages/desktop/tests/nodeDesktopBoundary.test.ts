import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, expect, it, vi } from "vitest";
import { createNodeDesktopBoundary } from "../src/nodeDesktopBoundary";

describe("createNodeDesktopBoundary", () => {
  it("wires Node settings, Vault, and River boundaries together", async () => {
    const directory = await mkdtemp(join(tmpdir(), "river-desktop-boundary-"));
    const vaultPath = join(directory, "Vault");
    await mkdir(vaultPath, { recursive: true });
    await writeFile(join(vaultPath, "note.md"), "# Note", "utf8");
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          ok: true,
          defaultProviderId: "openai",
          providers: [{ id: "openai", type: "openai-compatible", name: "OpenAI", defaultModel: "gpt-4.1" }]
        })
    });
    const boundary = createNodeDesktopBoundary({
      settingsPath: join(directory, "settings.json"),
      fetchImpl
    });
    await boundary.settings.write({ bridgeUrl: "http://127.0.0.1:8787", vaultPath });

    const session = await boundary.vault.pickVault();
    const status = await boundary.river.getStatus("http://127.0.0.1:8787");

    expect(session.handle).toBe(vaultPath);
    expect(session.index.notes.map((note) => note.path)).toContain("note.md");
    expect(status.defaultProviderId).toBe("openai");
  });
});
