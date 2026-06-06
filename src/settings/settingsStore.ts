import type { RiverSettings } from "../types";
import { DEFAULT_SETTINGS } from "./defaults";

export function mergeSettings(saved: Partial<RiverSettings> | undefined): RiverSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    excludedPaths: saved?.excludedPaths ?? DEFAULT_SETTINGS.excludedPaths,
    providers: saved?.providers ?? DEFAULT_SETTINGS.providers
  };
}
