import { describe, expect, it } from "vitest";
import { renderWorkspaceShell } from "../../src/ui/renderers";

describe("renderWorkspaceShell", () => {
  it("renders task list, thread, and side panels", () => {
    const root = document.createElement("div");
    renderWorkspaceShell(root);

    expect(root.querySelector(".local-river-task-list")?.textContent).toContain("Tasks");
    expect(root.querySelector(".local-river-thread")?.textContent).toContain("Current thread");
    expect(root.querySelector(".local-river-side")?.textContent).toContain("Context");
  });
});
