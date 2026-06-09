export interface RiverGuiSettings {
  bridgeUrl: string;
  bridgeToken?: string;
  vaultPath?: string;
}

export interface RiverGuiSettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const DEFAULT_GUI_SETTINGS: RiverGuiSettings = {
  bridgeUrl: "http://127.0.0.1:8787"
};

const SETTINGS_STORAGE_KEY = "local-river:gui-settings";
const LEGACY_BRIDGE_URL_STORAGE_KEY = "local-river:bridge-url";

export function readGuiSettings(storage: RiverGuiSettingsStorage | undefined = getBrowserSettingsStorage()): RiverGuiSettings {
  if (!storage) {
    return DEFAULT_GUI_SETTINGS;
  }

  const stored = parseStoredSettings(storage.getItem(SETTINGS_STORAGE_KEY));
  if (stored) {
    return normalizeGuiSettings(stored);
  }

  const legacyBridgeUrl = storage.getItem(LEGACY_BRIDGE_URL_STORAGE_KEY);
  if (legacyBridgeUrl) {
    return normalizeGuiSettings({ bridgeUrl: legacyBridgeUrl });
  }

  return DEFAULT_GUI_SETTINGS;
}

export function writeGuiSettings(settings: RiverGuiSettings, storage: RiverGuiSettingsStorage | undefined = getBrowserSettingsStorage()): RiverGuiSettings {
  const normalized = normalizeGuiSettings(settings);
  storage?.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}

export function normalizeGuiSettings(settings: Partial<RiverGuiSettings> | undefined): RiverGuiSettings {
  const vaultPath = normalizeOptionalText(settings?.vaultPath);
  const bridgeToken = normalizeOptionalText(settings?.bridgeToken);

  return {
    bridgeUrl: normalizeBridgeUrl(settings?.bridgeUrl ?? DEFAULT_GUI_SETTINGS.bridgeUrl),
    ...(bridgeToken ? { bridgeToken } : {}),
    ...(vaultPath ? { vaultPath } : {})
  };
}

export function normalizeBridgeUrl(value: string): string {
  return (value.trim() || DEFAULT_GUI_SETTINGS.bridgeUrl).replace(/\/+$/, "");
}

function parseStoredSettings(raw: string | null): Partial<RiverGuiSettings> | undefined {
  if (!raw?.trim()) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Partial<RiverGuiSettings>) : undefined;
  } catch {
    return undefined;
  }
}

function normalizeOptionalText(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized && normalized.length > 0 ? normalized : undefined;
}

function getBrowserSettingsStorage(): RiverGuiSettingsStorage | undefined {
  const candidate = (globalThis as { localStorage?: unknown }).localStorage;
  if (
    candidate &&
    typeof (candidate as RiverGuiSettingsStorage).getItem === "function" &&
    typeof (candidate as RiverGuiSettingsStorage).setItem === "function"
  ) {
    return candidate as RiverGuiSettingsStorage;
  }

  return undefined;
}
