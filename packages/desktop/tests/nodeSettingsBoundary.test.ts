import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, expect, it } from "vitest";
import { NodeSettingsBoundary } from "../src/nodeSettingsBoundary";

describe("NodeSettingsBoundary", () => {
  it("returns default GUI settings when the settings file does not exist", async () => {
    const settingsPath = join(await mkdtemp(join(tmpdir(), "river-settings-default-")), "settings.json");
    const boundary = new NodeSettingsBoundary({ settingsPath });

    await expect(boundary.read()).resolves.toEqual({ bridgeUrl: "http://127.0.0.1:8787" });
  });

  it("writes normalized GUI settings to a JSON file", async () => {
    const settingsPath = join(await mkdtemp(join(tmpdir(), "river-settings-write-")), "nested", "settings.json");
    const boundary = new NodeSettingsBoundary({ settingsPath });

    const settings = await boundary.write({ bridgeUrl: "http://localhost:8787/", vaultPath: " C:/Vault " });

    expect(settings).toEqual({ bridgeUrl: "http://localhost:8787", vaultPath: "C:/Vault" });
    expect(JSON.parse(await readFile(settingsPath, "utf8"))).toEqual({
      gui: { bridgeUrl: "http://localhost:8787", vaultPath: "C:/Vault" }
    });
  });

  it("reads existing GUI settings from disk", async () => {
    const settingsPath = join(await mkdtemp(join(tmpdir(), "river-settings-read-")), "settings.json");
    await writeFile(settingsPath, JSON.stringify({ gui: { bridgeUrl: "http://127.0.0.1:9999/", vaultPath: "D:/Vault" } }), "utf8");
    const boundary = new NodeSettingsBoundary({ settingsPath });

    await expect(boundary.read()).resolves.toEqual({ bridgeUrl: "http://127.0.0.1:9999", vaultPath: "D:/Vault" });
  });

  it("falls back to defaults for malformed JSON settings", async () => {
    const settingsPath = join(await mkdtemp(join(tmpdir(), "river-settings-malformed-")), "settings.json");
    await writeFile(settingsPath, "{ bad json", "utf8");
    const boundary = new NodeSettingsBoundary({ settingsPath });

    await expect(boundary.read()).resolves.toEqual({ bridgeUrl: "http://127.0.0.1:8787" });
  });
});
