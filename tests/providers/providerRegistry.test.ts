import { requestUrl } from "obsidian";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildProvider, findProviderProfile } from "../../src/providers/providerRegistry";
import type { ProviderProfile } from "../../src/types";

vi.mock("obsidian", () => ({
  requestUrl: vi.fn()
}));

const profiles: ProviderProfile[] = [
  {
    id: "openai",
    type: "openai-compatible",
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1/",
    apiKey: "openai-key",
    defaultModel: "gpt-4.1"
  },
  {
    id: "anthropic",
    type: "anthropic",
    name: "Anthropic",
    apiKey: "anthropic-key",
    defaultModel: "claude-3-7-sonnet-latest"
  },
  {
    id: "gemini",
    type: "gemini",
    name: "Gemini",
    apiKey: "gemini-key",
    defaultModel: "gemini-2.0-flash"
  }
];

function requestResponse(json: unknown, status = 200, text = "") {
  return {
    arrayBuffer: new ArrayBuffer(0),
    headers: {},
    json,
    text,
    status
  };
}

describe("buildProvider", () => {
  beforeEach(() => {
    vi.mocked(requestUrl).mockReset();
  });

  it("creates OpenAI-compatible providers", () => {
    const provider = buildProvider(profiles[0]);

    expect(provider.id).toBe("openai");
    expect(provider.profile).toBe(profiles[0]);
  });

  it("creates Anthropic providers", () => {
    const provider = buildProvider(profiles[1]);

    expect(provider.id).toBe("anthropic");
  });

  it("creates Gemini providers", () => {
    const provider = buildProvider(profiles[2]);

    expect(provider.id).toBe("gemini");
  });

  it("throws for unknown provider types", () => {
    expect(() =>
      buildProvider({ id: "x", type: "bad" as never, name: "Bad", apiKey: "", defaultModel: "x" })
    ).toThrow("Unsupported provider type: bad");
  });

  it("posts OpenAI-compatible chat completions and extracts assistant text", async () => {
    vi.mocked(requestUrl).mockResolvedValue(requestResponse({ choices: [{ message: { content: "OpenAI response" } }] }));
    const provider = buildProvider(profiles[0]);

    const response = await provider.complete({
      model: "gpt-4.1",
      messages: [{ role: "user", content: "Hello" }],
      sources: []
    });

    expect(response.text).toBe("OpenAI response");
    expect(requestUrl).toHaveBeenCalledWith({
      url: "https://api.openai.com/v1/chat/completions",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer openai-key"
      },
      body: JSON.stringify({ model: "gpt-4.1", messages: [{ role: "user", content: "Hello" }] })
    });
  });

  it("allows providers to use an injected HTTP client outside Obsidian", async () => {
    const httpClient = {
      postJson: vi.fn().mockResolvedValue({ choices: [{ message: { content: "Injected response" } }] })
    };
    const provider = buildProvider(profiles[0], { httpClient });

    const response = await provider.complete({
      model: "gpt-4.1",
      messages: [{ role: "user", content: "Hello" }],
      sources: []
    });

    expect(response.text).toBe("Injected response");
    expect(httpClient.postJson).toHaveBeenCalledWith(
      "https://api.openai.com/v1/chat/completions",
      { Authorization: "Bearer openai-key" },
      { model: "gpt-4.1", messages: [{ role: "user", content: "Hello" }] }
    );
    expect(requestUrl).not.toHaveBeenCalled();
  });

  it("posts Anthropic messages with system prompt separated and extracts text blocks", async () => {
    vi.mocked(requestUrl).mockResolvedValue(
      requestResponse({ content: [{ type: "text", text: "Anthropic " }, { type: "text", text: "response" }] })
    );
    const provider = buildProvider(profiles[1]);

    const response = await provider.complete({
      model: "claude-3-7-sonnet-latest",
      messages: [
        { role: "system", content: "Be brief." },
        { role: "user", content: "Hello" }
      ],
      sources: []
    });

    expect(response.text).toBe("Anthropic response");
    expect(requestUrl).toHaveBeenCalledWith({
      url: "https://api.anthropic.com/v1/messages",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": "anthropic-key",
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: "claude-3-7-sonnet-latest",
        max_tokens: 4000,
        system: "Be brief.",
        messages: [{ role: "user", content: "Hello" }]
      })
    });
  });

  it("posts Gemini generateContent with header auth, native roles, and extracts candidate text", async () => {
    vi.mocked(requestUrl).mockResolvedValue(
      requestResponse({ candidates: [{ content: { parts: [{ text: "Gemini " }, { text: "response" }] } }] })
    );
    const provider = buildProvider(profiles[2]);

    const response = await provider.complete({
      model: "gemini 2.0 flash",
      messages: [
        { role: "system", content: "Be brief." },
        { role: "user", content: "Hello" }
      ],
      sources: []
    });

    expect(response.text).toBe("Gemini response");
    expect(requestUrl).toHaveBeenCalledWith({
      url: "https://generativelanguage.googleapis.com/v1beta/models/gemini%202.0%20flash:generateContent",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": "gemini-key"
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: "Be brief." }] },
        contents: [{ role: "user", parts: [{ text: "Hello" }] }]
      })
    });
    const geminiRequest = vi.mocked(requestUrl).mock.calls[0][0];
    if (typeof geminiRequest === "string") {
      throw new Error("Expected Gemini request params");
    }
    expect(geminiRequest.url).not.toContain("gemini-key");
  });

  it("throws provider-specific errors for malformed or empty OpenAI responses", async () => {
    vi.mocked(requestUrl).mockResolvedValue(requestResponse({ choices: [{ message: { content: "" } }] }));
    const provider = buildProvider(profiles[0]);

    await expect(provider.complete({ model: "gpt-4.1", messages: [], sources: [] })).rejects.toThrow(
      "OpenAI-compatible provider returned an empty or malformed response"
    );
  });

  it("throws provider-specific errors for malformed or empty Anthropic responses", async () => {
    vi.mocked(requestUrl).mockResolvedValue(requestResponse({ content: [{ type: "text" }] }));
    const provider = buildProvider(profiles[1]);

    await expect(provider.complete({ model: "claude-3-7-sonnet-latest", messages: [], sources: [] })).rejects.toThrow(
      "Anthropic provider returned an empty or malformed response"
    );
  });

  it("throws provider-specific errors for malformed, empty, or blocked Gemini responses", async () => {
    vi.mocked(requestUrl).mockResolvedValue(requestResponse({ candidates: [{ finishReason: "SAFETY" }] }));
    const provider = buildProvider(profiles[2]);

    await expect(provider.complete({ model: "gemini-2.0-flash", messages: [], sources: [] })).rejects.toThrow(
      "Gemini provider returned no text"
    );
  });

  it("throws sanitized bounded diagnostics when provider HTTP requests fail", async () => {
    vi.mocked(requestUrl).mockResolvedValue(
      requestResponse({ error: { message: "Invalid key openai-key should be hidden" } }, 401, "x".repeat(500))
    );
    const provider = buildProvider(profiles[0]);

    let thrown: unknown;
    try {
      await provider.complete({ model: "gpt-4.1", messages: [], sources: [] });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(Error);
    const message = (thrown as Error).message;
    expect(message).toContain("Provider request failed with status 401");
    expect(message).toContain("Invalid key [redacted] should be hidden");
    expect(message).not.toContain("openai-key");
    expect(message.length).toBeLessThanOrEqual(220);
  });
});

describe("findProviderProfile", () => {
  it("finds provider profiles by id", () => {
    expect(findProviderProfile(profiles, "gemini")).toBe(profiles[2]);
  });

  it("throws when provider profiles are missing", () => {
    expect(() => findProviderProfile(profiles, "missing")).toThrow("Provider not found: missing");
  });
});
