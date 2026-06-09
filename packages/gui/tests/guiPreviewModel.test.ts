import { describe, expect, it } from "vitest";
import { createGuiPreviewState } from "../src/guiPreviewModel";

describe("createGuiPreviewState", () => {
  it("builds a first-run River GUI state with task, context, action, and session lanes", () => {
    const state = createGuiPreviewState();

    expect(state.tasks.length).toBeGreaterThanOrEqual(3);
    expect(state.selectedTask.title).toBe("Provider routing");
    expect(state.selectedTask.provider).toBe("OpenAI");
    expect(state.context.keywordSources.map((source) => source.path)).toContain("Docs/provider-routing.md");
    expect(state.openActions.filter((action) => action.status === "open")).toHaveLength(3);
    expect(state.agentSessions.map((session) => session.agent)).toContain("Codex");
  });
});
