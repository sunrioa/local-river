import type { Server } from "node:http";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { mkdir } from "node:fs/promises";
import { loadBridgeConfigFromEnv, type BridgeConfig } from "../../bridge/src/config";
import { startBridgeServer } from "../../bridge/src/server";
import { DEFAULT_GUI_SETTINGS, normalizeBridgeUrl } from "../../gui/src/guiSettings";
import type { RiverGuiManagedBridgeStatus, RiverGuiStartManagedBridgeInput } from "../../gui/src/guiRiverClient";
import type { DesktopManagedBridgeBoundary, DesktopSettingsBoundary } from "./mainBoundary";

export interface NodeManagedBridgeBoundaryOptions {
  settings: DesktopSettingsBoundary;
  configPath: string;
  defaultBridgeUrl?: string;
}

export class NodeManagedBridgeBoundary implements DesktopManagedBridgeBoundary {
  private server?: Server;
  private status: RiverGuiManagedBridgeStatus;

  constructor(private readonly options: NodeManagedBridgeBoundaryOptions) {
    const bridgeUrl = normalizeBridgeUrl(options.defaultBridgeUrl ?? DEFAULT_GUI_SETTINGS.bridgeUrl);
    this.status = {
      available: true,
      running: false,
      bridgeUrl,
      ...parseBridgeUrl(bridgeUrl),
      configPath: options.configPath
    };
  }

  async getStatus(): Promise<RiverGuiManagedBridgeStatus> {
    return { ...this.status, running: Boolean(this.server) };
  }

  async start(input: RiverGuiStartManagedBridgeInput): Promise<RiverGuiManagedBridgeStatus> {
    if (this.server) {
      return this.getStatus();
    }

    const settings = await this.options.settings.read();
    const bridgeUrl = normalizeBridgeUrl(input.bridgeUrl ?? settings.bridgeUrl ?? this.status.bridgeUrl);
    const parsed = parseBridgeUrl(bridgeUrl);
    await mkdir(dirname(this.options.configPath), { recursive: true });

    const configPath = process.env.RIVER_BRIDGE_CONFIG ?? this.options.configPath;
    const configEnv = {
        ...process.env,
        RIVER_BRIDGE_CONFIG: process.env.RIVER_BRIDGE_CONFIG && existsSync(process.env.RIVER_BRIDGE_CONFIG) ? process.env.RIVER_BRIDGE_CONFIG : undefined,
        RIVER_BRIDGE_HOST: parsed.host,
        RIVER_BRIDGE_PORT: String(parsed.port),
        RIVER_BRIDGE_TOKEN: input.bridgeToken ?? settings.bridgeToken,
        RIVER_VAULT_PATH: input.vaultPath ?? settings.vaultPath,
        RIVER_BRIDGE_ORIGINS: "*"
      };
    const config: BridgeConfig = {
      ...loadBridgeConfigFromEnv(configEnv),
      host: parsed.host,
      port: parsed.port,
      authToken: input.bridgeToken ?? settings.bridgeToken,
      vaultPath: input.vaultPath ?? settings.vaultPath,
      configPath,
      allowedOrigins: ["*"]
    };

    try {
      this.server = await startBridgeServer(config);
      this.status = {
        available: true,
        running: true,
        bridgeUrl,
        host: config.host,
        port: config.port,
        configPath: config.configPath,
        vaultPath: config.vaultPath
      };
      await this.options.settings.write({
        ...settings,
        bridgeUrl,
        ...(input.bridgeToken ?? settings.bridgeToken ? { bridgeToken: input.bridgeToken ?? settings.bridgeToken } : {}),
        ...(config.vaultPath ? { vaultPath: config.vaultPath } : {})
      });
    } catch (error) {
      this.server = undefined;
      this.status = {
        available: true,
        running: false,
        bridgeUrl,
        ...parsed,
        configPath: config.configPath,
        vaultPath: config.vaultPath,
        error: error instanceof Error ? error.message : String(error)
      };
    }

    return this.getStatus();
  }

  async stop(): Promise<RiverGuiManagedBridgeStatus> {
    const server = this.server;
    this.server = undefined;
    if (server) {
      server.closeAllConnections?.();
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
    this.status = {
      ...this.status,
      running: false,
      error: undefined
    };
    return this.getStatus();
  }
}

function parseBridgeUrl(bridgeUrl: string): { host: string; port: number } {
  const parsed = new URL(bridgeUrl);
  return {
    host: parsed.hostname || "127.0.0.1",
    port: parsed.port ? Number.parseInt(parsed.port, 10) : parsed.protocol === "https:" ? 443 : 80
  };
}
