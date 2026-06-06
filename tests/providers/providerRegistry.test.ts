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

function requestResponse(json: unknown, status = 200) {
  return {
    arrayBuffer: new ArrayBuffer(0),
    headers: {},
    json,
    text: "",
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

  it("posts Gemini generateContent prompts and extracts candidate text", async () => {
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
      url: "https://generativelanguage.googleapis.com/v1beta/models/gemini%202.0%20flash:generateContent?key=gemini-key",
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: "SYSTEM:\nBe brief.\n\nUSER:\nHello" }] }]
      })
    });
  });

  it("throws when provider HTTP requests fail", async () => {
    vi.mocked(requestUrl).mockResolvedValue(requestResponse({}, 401));
    const provider = buildProvider(profiles[0]);

    await expect(provider.complete({ model: "gpt-4.1", messages: [], sources: [] })).rejects.toThrow(
      "Provider request failed with status 401"
    );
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
