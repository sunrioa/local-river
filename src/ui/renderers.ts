import type { ProviderProfile } from "../types";

export interface WorkspaceShellOptions {
  providers?: ProviderProfile[];
  defaultProviderId?: string;
}

export function renderWorkspaceShell(root: HTMLElement, options: WorkspaceShellOptions = {}): void {
  root.empty();
  root.addClass("local-river-workspace");

  const taskList = root.createDiv({ cls: "local-river-panel local-river-task-list" });
  taskList.createDiv({ cls: "local-river-panel-title", text: "Tasks" });
  taskList.createEl("button", { text: "New task", cls: "mod-cta" });
  taskList.createDiv({ text: "Active" });
  taskList.createDiv({ text: "Waiting" });
  taskList.createDiv({ text: "Blocked" });
  taskList.createDiv({ text: "Closed" });

  const thread = root.createDiv({ cls: "local-river-panel local-river-thread" });
  thread.createDiv({ cls: "local-river-panel-title", text: "Current thread" });
  thread.createEl("input", { cls: "local-river-task-title", attr: { placeholder: "Task title", "aria-label": "Task title" } });
  const providerSelect = thread.createEl("select", { cls: "local-river-provider-select", attr: { "aria-label": "Provider" } });
  for (const provider of options.providers ?? []) {
    const option = document.createElement("option");
    option.value = provider.id;
    option.textContent = provider.name;
    providerSelect.appendChild(option);
  }
  if (options.defaultProviderId) {
    providerSelect.value = options.defaultProviderId;
  }
  thread.createEl("textarea", {
    cls: "local-river-prompt",
    attr: { rows: "4", placeholder: "Ask River about this task", "aria-label": "Ask River about this task" }
  });
  thread.createEl("button", { text: "New task", cls: "local-river-new-task" });
  thread.createEl("button", { text: "Ask River", cls: "local-river-ask" });
  thread.createEl("button", { text: "Sync actions", cls: "local-river-sync-actions" });

  const side = root.createDiv({ cls: "local-river-panel local-river-side" });
  side.createDiv({ cls: "local-river-panel-title", text: "Context" });
  side.createDiv({ text: "Pinned notes" });
  side.createDiv({ text: "Decisions" });
  side.createDiv({ text: "Actions" });
  side.createDiv({ text: "Pattern candidates" });
}
