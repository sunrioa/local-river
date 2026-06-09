import { describe, expect, it, vi } from "vitest";
import { NodeRiverBoundary } from "../src/nodeRiverBoundary";

describe("NodeRiverBoundary", () => {
  it("calls the configured bridge for status and Ask River", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            ok: true,
            defaultProviderId: "openai",
            providers: [{ id: "openai", type: "openai-compatible", name: "OpenAI", defaultModel: "gpt-4.1" }]
          })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ text: "Answer", providerId: "openai", model: "gpt-4.1", sources: [] })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            ok: true,
            correction: {
              id: "correction-1",
              sessionId: "session-codex",
              mode: "inject-next-turn",
              reviewer: "reviewer",
              message: "Pause.",
              createdAt: "2026-06-08T08:45:00.000Z",
              status: "queued"
            }
          })
      });
    const boundary = new NodeRiverBoundary(fetchImpl);

    const status = await boundary.getStatus("http://127.0.0.1:8787");
    const answer = await boundary.ask({
      bridgeUrl: "http://127.0.0.1:8787",
      providerId: "openai",
      messages: [{ role: "user", content: "Hello" }]
    });
    const correction = await boundary.sendAgentCorrection({
      bridgeUrl: "http://127.0.0.1:8787",
      sessionId: "session-codex",
      message: "Pause."
    });

    expect(status.defaultProviderId).toBe("openai");
    expect(answer.text).toBe("Answer");
    expect(correction.correction.sessionId).toBe("session-codex");
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });
});
