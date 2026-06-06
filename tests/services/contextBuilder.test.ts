import { describe, expect, it } from "vitest";
import { buildRiverMessages } from "../../src/services/contextBuilder";
import { runRiver } from "../../src/services/riverAgent";
import type { ModelProvider, ProviderRequest } from "../../src/providers/types";

describe("buildRiverMessages", () => {
  it("includes task thread, sources, and user prompt", () => {
    const messages = buildRiverMessages({
      threadMarkdown: "# Task\n\n## Current Goal\nShip MVP",
      prompt: "What is next?",
      sources: [{ path: "A.md", title: "A", score: 5, excerpt: "Use Markdown-first" }]
    });

    expect(messages[0].role).toBe("system");
    expect(messages[0].content).toContain("You are River inside Obsidian");
    expect(messages[0].content).toContain("Cite the provided source paths");
    expect(messages[1].role).toBe("user");
    expect(messages[1].content).toContain("# Task");
    expect(messages[1].content).toContain("Source 1: A");
    expect(messages[1].content).toContain("Path: A.md");
    expect(messages[1].content).toContain("Score: 5");
    expect(messages[1].content).toContain("Use Markdown-first");
    expect(messages[1].content).toContain("What is next?");
  });

  it("states when no retrieved sources are available", () => {
    const messages = buildRiverMessages({
      threadMarkdown: "# Task",
      prompt: "Continue",
      sources: []
    });

    expect(messages[1].content).toContain("No retrieved sources.");
  });
});

describe("runRiver", () => {
  it("sends built context to the provider and returns a river turn", async () => {
    let capturedRequest: ProviderRequest | undefined;
    const provider: ModelProvider = {
      id: "provider-1",
      profile: {
        id: "provider-1",
        type: "openai-compatible",
        name: "Local",
        apiKey: "test-key",
        defaultModel: "river-test"
      },
      complete: async (request) => {
        capturedRequest = request;
        return { text: "Do the next action." };
      }
    };
    const sources = [{ path: "A.md", title: "A", score: 5, excerpt: "Use Markdown-first" }];

    const turn = await runRiver({
      provider,
      model: "river-test",
      threadMarkdown: "# Task",
      prompt: "What is next?",
      timestamp: "2026-06-06T00:00:00.000Z",
      sources
    });

    expect(capturedRequest?.model).toBe("river-test");
    expect(capturedRequest?.sources).toEqual(sources);
    expect(capturedRequest?.messages[1].content).toContain("What is next?");
    expect(turn).toEqual({
      timestamp: "2026-06-06T00:00:00.000Z",
      providerId: "provider-1",
      model: "river-test",
      prompt: "What is next?",
      response: "Do the next action.",
      sources
    });
  });
});
