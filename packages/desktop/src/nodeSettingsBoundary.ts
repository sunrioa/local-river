import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { DEFAULT_GUI_SETTINGS, normalizeGuiSettings, type RiverGuiSettings } from "../../gui/src/guiSettings";
import type { DesktopSettingsBoundary } from "./mainBoundary";

export interface NodeSettingsBoundaryOptions {
  settingsPath: string;
}

interface DesktopSettingsFile {
  gui?: Partial<RiverGuiSettings>;
}

export class NodeSettingsBoundary implements DesktopSettingsBoundary {
  private readonly settingsPath: string;

  constructor(options: NodeSettingsBoundaryOptions) {
    this.settingsPath = resolve(options.settingsPath);
  }

  async read(): Promise<RiverGuiSettings> {
    try {
      const file = JSON.parse(await readFile(this.settingsPath, "utf8")) as DesktopSettingsFile;
      return normalizeGuiSettings(file.gui);
    } catch (error) {
      if (isMissingFile(error)) {
        return DEFAULT_GUI_SETTINGS;
      }

      if (error instanceof SyntaxError) {
        return DEFAULT_GUI_SETTINGS;
      }

      throw error;
    }
  }

  async write(settings: RiverGuiSettings): Promise<RiverGuiSettings> {
    const normalized = normalizeGuiSettings(settings);
    await mkdir(dirname(this.settingsPath), { recursive: true });
    await writeFile(this.settingsPath, `${JSON.stringify({ gui: normalized }, null, 2)}\n`, "utf8");
    return normalized;
  }
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === "ENOENT";
}
