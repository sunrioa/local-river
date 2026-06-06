import { t } from "../i18n";
import type { ProviderProfile, RiverLanguage } from "../types";

export interface WorkspaceShellOptions {
  language?: RiverLanguage;
  providers?: ProviderProfile[];
  defaultProviderId?: string;
  riverRoot?: string;
}

export function renderWorkspaceShell(root: HTMLElement, options: WorkspaceShellOptions = {}): void {
  const language = options.language ?? "zh-CN";
  const riverRoot = options.riverRoot ?? "River";
  root.empty();
  root.addClass("local-river-workspace");

  const taskList = root.createDiv({ cls: "local-river-panel local-river-task-list" });
  taskList.createDiv({ cls: "local-river-panel-title", text: t(language, "workspace.tasks") });
  const statuses = [
    ["active", "workspace.active"],
    ["waiting", "workspace.waiting"],
    ["blocked", "workspace.blocked"],
    ["closed", "workspace.closed"]
  ] as const;
  const statusList = taskList.createDiv({ cls: "local-river-status-list" });
  for (const [status, key] of statuses) {
    statusList.createDiv({ cls: `local-river-status-item local-river-status-${status}`, text: t(language, key) });
  }

  const thread = root.createDiv({ cls: "local-river-panel local-river-thread" });
  thread.createDiv({ cls: "local-river-panel-title", text: t(language, "workspace.currentThread") });
  const controls = thread.createDiv({ cls: "local-river-control-row" });
  controls.createEl("input", {
    cls: "local-river-task-title",
    attr: { placeholder: t(language, "workspace.taskTitle"), "aria-label": t(language, "workspace.taskTitle") }
  });
  const providerSelect = controls.createEl("select", { cls: "local-river-provider-select", attr: { "aria-label": t(language, "workspace.provider") } });
  for (const provider of options.providers ?? []) {
    const option = document.createElement("option");
    option.value = provider.id;
    option.textContent = `${provider.name} - ${provider.defaultModel}`;
    providerSelect.appendChild(option);
  }
  if (options.defaultProviderId) {
    providerSelect.value = options.defaultProviderId;
  }
  thread.createEl("textarea", {
    cls: "local-river-prompt",
    attr: { rows: "4", placeholder: t(language, "workspace.prompt"), "aria-label": t(language, "workspace.prompt") }
  });
  const actions = thread.createDiv({ cls: "local-river-action-row" });
  actions.createEl("button", { text: t(language, "workspace.newTask"), cls: "mod-cta local-river-new-task" });
  actions.createEl("button", {
    text: t(language, "workspace.askRiver"),
    cls: "local-river-ask",
    attr: { disabled: "true", title: t(language, "workspace.askRiver") }
  });
  actions.createEl("button", {
    text: t(language, "workspace.syncActions"),
    cls: "local-river-sync-actions",
    attr: { disabled: "true", title: t(language, "workspace.syncActions") }
  });
  thread.createDiv({ cls: "local-river-write-hint", text: t(language, "workspace.writeHint").replace("River/Threads", `${riverRoot}/Threads`) });

  const side = root.createDiv({ cls: "local-river-panel local-river-side" });
  side.createDiv({ cls: "local-river-panel-title", text: t(language, "workspace.context") });
  side.createDiv({ cls: "local-river-context-item", text: t(language, "workspace.currentTaskThread") });
  side.createDiv({ cls: "local-river-context-item", text: t(language, "workspace.keywordRetrieval") });
  side.createDiv({ cls: "local-river-context-item", text: t(language, "workspace.decisionsAndActions") });
}
