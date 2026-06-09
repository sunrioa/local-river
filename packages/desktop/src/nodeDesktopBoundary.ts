import type { BridgeFetchLike } from "../../gui/src/bridgeClient";
import type { DesktopMainBoundary } from "./mainBoundary";
import { NodeManagedBridgeBoundary } from "./nodeManagedBridgeBoundary";
import { NodeRiverBoundary } from "./nodeRiverBoundary";
import { NodeSettingsBoundary } from "./nodeSettingsBoundary";
import { NodeVaultBoundary } from "./nodeVaultBoundary";

export interface NodeDesktopBoundaryOptions {
  settingsPath: string;
  bridgeConfigPath?: string;
  defaultVaultPath?: string;
  fetchImpl?: BridgeFetchLike;
}

export function createNodeDesktopBoundary(options: NodeDesktopBoundaryOptions): DesktopMainBoundary<string> {
  const settings = new NodeSettingsBoundary({ settingsPath: options.settingsPath });

  return {
    settings,
    vault: new NodeVaultBoundary({
      defaultVaultPath: options.defaultVaultPath,
      settings
    }),
    river: new NodeRiverBoundary(options.fetchImpl),
    bridge: new NodeManagedBridgeBoundary({
      settings,
      configPath: options.bridgeConfigPath ?? options.settingsPath.replace(/\.json$/i, "-bridge.json")
    })
  };
}
