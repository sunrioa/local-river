import { describe, expect, it } from "vitest";
import { appendTimelineEvent, createTaskThreadMarkdown } from "../../src/markdown/taskThreadMarkdown";
import { parseTimelineEvents } from "../../src/core/timeline";

describe("thread timeline", () => {
  it("parses timeline events appended to English and Chinese task threads", () => {
    const base = createTaskThreadMarkdown(
      {
        title: "Timeline task",
        status: "active",
        providerId: "openai",
        model: "gpt-4.1",
        created: "2026-06-08",
        updated: "2026-06-08"
      },
      "en"
    );
    const updated = appendTimelineEvent(base, {
      id: "decision-1",
      type: "decision",
      timestamp: "2026-06-08T08:00:00.000Z",
      actor: "lead",
      topic: "Bridge auth",
      decision: "Use Bearer token for cross-host bridge access.",
      status: "accepted"
    });

    expect(parseTimelineEvents(updated)).toEqual([
      expect.objectContaining({
        id: "decision-1",
        type: "decision",
        actor: "lead",
        topic: "Bridge auth",
        decision: "Use Bearer token for cross-host bridge access.",
        status: "accepted"
      })
    ]);
  });
});
