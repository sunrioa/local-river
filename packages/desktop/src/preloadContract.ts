import type { DesktopMainBoundary } from "./mainBoundary";

export interface LocalRiverDesktopApi {
  settings: DesktopMainBoundary["settings"];
  vault: DesktopMainBoundary["vault"];
  river: DesktopMainBoundary["river"];
  bridge?: NonNullable<DesktopMainBoundary["bridge"]>;
}

export function createLocalRiverDesktopApi(boundary: DesktopMainBoundary): LocalRiverDesktopApi {
  return {
    settings: boundary.settings,
    vault: boundary.vault,
    river: boundary.river,
    ...(boundary.bridge ? { bridge: boundary.bridge } : {})
  };
}

declare global {
  interface Window {
    localRiverDesktop?: LocalRiverDesktopApi;
  }
}
