import { getDesktopApiFromWindow, loadDesktopRendererAdapters } from "../../desktop/src/rendererAdapters";
import type { RiverGuiAppProps } from "./App";

export async function loadDesktopGuiProps(win: Pick<Window, "localRiverDesktop"> = window): Promise<Partial<RiverGuiAppProps>> {
  const api = getDesktopApiFromWindow(win);
  if (!api) {
    return {};
  }

  return loadDesktopRendererAdapters(api);
}
