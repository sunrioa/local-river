import { ItemView, type WorkspaceLeaf } from "obsidian";
import { PLUGIN_NAME, VIEW_TYPE_RIVER_WORKSPACE } from "../constants";
import { renderWorkspaceShell } from "./renderers";

export class RiverWorkspaceView extends ItemView {
  constructor(leaf: WorkspaceLeaf) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE_RIVER_WORKSPACE;
  }

  getDisplayText(): string {
    return PLUGIN_NAME;
  }

  async onOpen(): Promise<void> {
    renderWorkspaceShell(this.contentEl);
  }
}
