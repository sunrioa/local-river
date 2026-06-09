import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { ProviderProfile } from "../../../src/types";

export interface BridgeConfig {
  host: string;
  port: number;
  allowedOrigins: string[];
  authToken?: string;
  defaultProviderId: string;
  providers: ProviderProfile[];
  vaultPath?: string;
  riverRoot: string;
  configPath?: string;
}

export function loadBridgeConfigFromEnv(env: Record<string, string | undefined>): BridgeConfig {
  const fileConfig = env.RIVER_BRIDGE_CONFIG ? loadBridgeConfigFile(env.RIVER_BRIDGE_CONFIG) : {};
  const providers = parseProviders(env.RIVER_PROVIDERS_JSON) ?? fileConfig.providers ?? [];
  const defaultProviderId = env.RIVER_DEFAULT_PROVIDER_ID ?? fileConfig.defaultProviderId ?? providers[0]?.id ?? "openai";

  return {
    host: env.RIVER_BRIDGE_HOST ?? fileConfig.host ?? "127.0.0.1",
    port: parsePort(env.RIVER_BRIDGE_PORT, fileConfig.port),
    allowedOrigins: parseAllowedOrigins(env.RIVER_BRIDGE_ORIGINS, fileConfig.allowedOrigins),
    authToken: normalizeOptionalText(env.RIVER_BRIDGE_TOKEN ?? fileConfig.authToken),
    defaultProviderId,
    providers,
    vaultPath: env.RIVER_VAULT_PATH ?? fileConfig.vaultPath,
    riverRoot: env.RIVER_ROOT ?? fileConfig.riverRoot ?? "River",
    configPath: env.RIVER_BRIDGE_CONFIG
  };
}

export async function persistBridgeConfig(config: BridgeConfig): Promise<boolean> {
  if (!config.configPath) {
    return false;
  }

  const serializableConfig = {
    host: config.host,
    port: config.port,
    allowedOrigins: config.allowedOrigins,
    ...(config.authToken ? { authToken: config.authToken } : {}),
    defaultProviderId: config.defaultProviderId,
    providers: config.providers,
    ...(config.vaultPath ? { vaultPath: config.vaultPath } : {}),
    riverRoot: config.riverRoot
  };
  await mkdir(dirname(config.configPath), { recursive: true });
  await writeFile(config.configPath, `${JSON.stringify(serializableConfig, null, 2)}\n`, "utf8");
  return true;
}

function loadBridgeConfigFile(path: string): Partial<BridgeConfig> {
  if (!existsSync(path)) {
    throw new Error(
      [
        `Bridge config file not found: ${path}`,
        "Create it from packages/bridge/bridge.config.example.json, then set your local Provider API key."
      ].join("\n")
    );
  }

  return JSON.parse(readFileSync(path, "utf8")) as Partial<BridgeConfig>;
}

function parseProviders(value: string | undefined): ProviderProfile[] | undefined {
  if (!value?.trim()) {
    return undefined;
  }

  const parsed = JSON.parse(value) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error("RIVER_PROVIDERS_JSON must be a JSON array");
  }

  return parsed as ProviderProfile[];
}

function parsePort(value: string | undefined, fallback: number | undefined): number {
  if (!value) {
    return fallback ?? 8787;
  }

  const port = Number.parseInt(value, 10);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid RIVER_BRIDGE_PORT: ${value}`);
  }

  return port;
}

function parseAllowedOrigins(value: string | undefined, fallback: string[] | undefined): string[] {
  if (!value?.trim()) {
    return fallback ?? ["http://127.0.0.1:5174", "http://localhost:5174"];
  }

  return value
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

function normalizeOptionalText(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}
