import { ItemView, type WorkspaceLeaf } from "obsidian";
import type LocalRiverPlugin from "../main";
import { PLUGIN_NAME, VIEW_TYPE_RIVER_WORKSPACE } from "../constants";
import { renderWorkspaceShell } from "./renderers";

export class RiverWorkspaceView extends ItemView {
  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: LocalRiverPlugin
  ) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE_RIVER_WORKSPACE;
  }

  getDisplayText(): string {
    return PLUGIN_NAME;
  }

  async onOpen(): Promise<void> {
    renderWorkspaceShell(this.contentEl, {
      language: this.plugin.settings.language,
      providers: this.plugin.settings.providers,
      defaultProviderId: this.plugin.settings.defaultProviderId,
      riverRoot: this.plugin.settings.riverRoot
    });
    this.bindEvents();
  }

  private bindEvents(): void {
    const newTaskButton = this.contentEl.querySelector<HTMLButtonElement>(".local-river-new-task");
    newTaskButton?.addEventListener("click", () => {
      void this.plugin.createTaskFromWorkspace(this.contentEl);
    });
    const askRiverButton = this.contentEl.querySelector<HTMLButtonElement>(".local-river-ask");
    askRiverButton?.addEventListener("click", () => {
      void this.plugin.askRiverFromWorkspace(this.contentEl);
    });
    const previewButton = this.contentEl.querySelector<HTMLButtonElement>(".local-river-preview-context");
    previewButton?.addEventListener("click", () => {
      void this.plugin.previewContextFromWorkspace(this.contentEl);
    });
  }
}
