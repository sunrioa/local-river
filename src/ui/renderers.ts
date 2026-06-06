export function renderWorkspaceShell(root: HTMLElement): void {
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
  thread.createEl("textarea", {
    cls: "local-river-prompt",
    attr: { rows: "4", placeholder: "Ask River about this task", "aria-label": "Ask River about this task" }
  });
  thread.createEl("button", { text: "Ask River" });

  const side = root.createDiv({ cls: "local-river-panel local-river-side" });
  side.createDiv({ cls: "local-river-panel-title", text: "Context" });
  side.createDiv({ text: "Pinned notes" });
  side.createDiv({ text: "Decisions" });
  side.createDiv({ text: "Actions" });
  side.createDiv({ text: "Pattern candidates" });
}
