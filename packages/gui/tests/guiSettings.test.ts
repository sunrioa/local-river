import { describe, expect, it } from "vitest";
import { normalizeBridgeUrl, readGuiSettings, writeGuiSettings, type RiverGuiSettingsStorage } from "../src/guiSettings";

describe("GUI settings", () => {
  it("returns default settings when no storage is available", () => {
    expect(readGuiSettings(undefined)).toEqual({ bridgeUrl: "http://127.0.0.1:8787" });
  });

  it("reads normalized settings from the GUI settings storage key", () => {
    const storage = memoryStorage({
      "local-river:gui-settings": JSON.stringify({ bridgeUrl: "http://localhost:8787/", bridgeToken: " token ", vaultPath: " C:/Vault " })
    });

    expect(readGuiSettings(storage)).toEqual({ bridgeUrl: "http://localhost:8787", bridgeToken: "token", vaultPath: "C:/Vault" });
  });

  it("falls back to the legacy bridge URL key", () => {
    const storage = memoryStorage({
      "local-river:bridge-url": "http://127.0.0.1:9999/"
    });

    expect(readGuiSettings(storage)).toEqual({ bridgeUrl: "http://127.0.0.1:9999" });
  });

  it("writes normalized settings as one JSON object", () => {
    const storage = memoryStorage();

    const settings = writeGuiSettings({ bridgeUrl: "http://localhost:8787/", bridgeToken: " token ", vaultPath: " C:/Vault " }, storage);

    expect(settings).toEqual({ bridgeUrl: "http://localhost:8787", bridgeToken: "token", vaultPath: "C:/Vault" });
    expect(storage.getItem("local-river:gui-settings")).toBe(JSON.stringify(settings));
  });

  it("drops empty Vault paths during normalization", () => {
    const settings = writeGuiSettings({ bridgeUrl: "http://localhost:8787", vaultPath: "   " }, memoryStorage());

    expect(settings).toEqual({ bridgeUrl: "http://localhost:8787" });
  });

  it("normalizes empty bridge URLs back to the default", () => {
    expect(normalizeBridgeUrl("   ")).toBe("http://127.0.0.1:8787");
  });
});

function memoryStorage(initial: Record<string, string> = {}): RiverGuiSettingsStorage {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    }
  };
}
