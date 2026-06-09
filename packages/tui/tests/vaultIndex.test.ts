import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadVaultIndex } from "../src/vaultIndex";

const tmpRoot = join(process.cwd(), ".tmp-tests", "vault-index");

describe("loadVaultIndex", () => {
  beforeEach(async () => {
    await rm(tmpRoot, { force: true, recursive: true });
    await mkdir(join(tmpRoot, "River", "Channels"), { recursive: true });
    await mkdir(join(tmpRoot, "River", "Threads"), { recursive: true });
    await mkdir(join(tmpRoot, "River", "Actions"), { recursive: true });
    await mkdir(join(tmpRoot, "RIVER_SKILLS"), { recursive: true });
    await mkdir(join(tmpRoot, ".obsidian"), { recursive: true });
    await writeFile(
      join(tmpRoot, "River", "Channels", "infra-debug.md"),
      ["---", "type: river-channel", "id: infra-debug", "name: Infra Debug", "visibility: restricted", "---", "", "# Infra Debug"].join("\n")
    );
    await writeFile(
      join(tmpRoot, "River", "Threads", "2026-06-07_provider-routing.md"),
      [
        "---",
        "river:",
        "  channel: infra-debug",
        "---",
        "",
        "# Provider routing",
        "",
        "## 当前目标",
        "",
        "Choose providers per task.",
        "",
        "## Timeline",
        "",
        "### 2026-06-08T08:00:00.000Z · action",
        "",
        "- id: action-1",
        "- actor: River",
        "- status: open",
        "",
        "> Wire TUI timeline."
      ].join("\n")
    );
    await writeFile(join(tmpRoot, "River", "Threads", "2026-06-06_older.md"), "# Older task\n");
    await writeFile(join(tmpRoot, "RIVER.md"), "# River Project\n\nUse task-visible context.");
    await writeFile(join(tmpRoot, "RIVER_MEMORY.md"), "# Memory\n\n- Provider selection is per task\n");
    await writeFile(join(tmpRoot, "RIVER_SKILLS", "review.md"), "Review AI work.");
    await writeFile(join(tmpRoot, ".obsidian", "private.md"), "# Private\n");
  });

  afterEach(async () => {
    await rm(tmpRoot, { force: true, recursive: true });
  });

  it("loads River task threads and searchable notes from a local vault", async () => {
    const index = await loadVaultIndex({ vaultPath: tmpRoot, riverRoot: "River" });

    expect(index.threads.map((thread) => thread.path)).toEqual([
      "River/Threads/2026-06-07_provider-routing.md",
      "River/Threads/2026-06-06_older.md"
    ]);
    expect(index.threads[0]).toMatchObject({
      title: "Provider routing",
      basename: "2026-06-07_provider-routing",
      channelId: "infra-debug"
    });
    expect(index.channels?.[0]).toMatchObject({ id: "infra-debug", name: "Infra Debug" });
    expect(index.threads[0].timelineEvents?.[0]).toMatchObject({ type: "action", text: "Wire TUI timeline." });
    expect(index.notes.map((note) => note.path)).toContain("RIVER.md");
    expect(index.notes.map((note) => note.path)).toContain("RIVER_MEMORY.md");
    expect(index.notes.map((note) => note.path)).toContain("RIVER_SKILLS/review.md");
    expect(index.notes.map((note) => note.path)).not.toContain(".obsidian/private.md");
  });
});
