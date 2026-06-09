import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadBridgeConfigFromEnv, persistBridgeConfig } from "../src/config";

describe("loadBridgeConfigFromEnv", () => {
  it("starts with safe local defaults even before providers are configured", () => {
    const config = loadBridgeConfigFromEnv({});

    expect(config.host).toBe("127.0.0.1");
    expect(config.port).toBe(8787);
    expect(config.defaultProviderId).toBe("openai");
    expect(config.providers).toEqual([]);
    expect(config.riverRoot).toBe("River");
  });

  it("loads provider profiles from a local config file without requiring environment JSON", () => {
    const directory = mkdtempSync(join(tmpdir(), "river-bridge-config-"));
    const configPath = join(directory, "bridge.config.json");
    writeFileSync(
      configPath,
      JSON.stringify({
        defaultProviderId: "openai",
        providers: [
          {
            id: "openai",
            type: "openai-compatible",
            name: "OpenAI",
            apiKey: "file-key",
            defaultModel: "gpt-4.1"
          }
        ],
        vaultPath: "C:/Vault",
        riverRoot: "TeamRiver"
      })
    );

    try {
      const config = loadBridgeConfigFromEnv({ RIVER_BRIDGE_CONFIG: configPath });

      expect(config.defaultProviderId).toBe("openai");
      expect(config.providers[0]?.apiKey).toBe("file-key");
      expect(config.vaultPath).toBe("C:/Vault");
      expect(config.riverRoot).toBe("TeamRiver");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("explains how to create a missing local config file", () => {
    const missingPath = join(tmpdir(), "missing-river-bridge-config.json");

    expect(() => loadBridgeConfigFromEnv({ RIVER_BRIDGE_CONFIG: missingPath })).toThrow(
      /Create it from packages\/bridge\/bridge\.config\.example\.json/
    );
  });

  it("persists provider updates back to the configured bridge config file", async () => {
    const directory = mkdtempSync(join(tmpdir(), "river-bridge-config-write-"));
    const configPath = join(directory, "bridge.config.json");
    writeFileSync(
      configPath,
      JSON.stringify({
        defaultProviderId: "openai",
        providers: [
          {
            id: "openai",
            type: "openai-compatible",
            name: "OpenAI",
            apiKey: "old-key",
            defaultModel: "gpt-4.1"
          }
        ]
      })
    );

    try {
      const config = loadBridgeConfigFromEnv({ RIVER_BRIDGE_CONFIG: configPath });
      config.providers = [
        {
          id: "anthropic",
          type: "anthropic",
          name: "Anthropic",
          apiKey: "new-key",
          defaultModel: "claude-sonnet-4"
        }
      ];
      config.defaultProviderId = "anthropic";

      await expect(persistBridgeConfig(config)).resolves.toBe(true);
      const persisted = JSON.parse(await readFile(configPath, "utf8")) as { defaultProviderId: string; providers: Array<{ id: string; apiKey: string }> };

      expect(persisted.defaultProviderId).toBe("anthropic");
      expect(persisted.providers).toEqual([{ id: "anthropic", type: "anthropic", name: "Anthropic", apiKey: "new-key", defaultModel: "claude-sonnet-4" }]);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
