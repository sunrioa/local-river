import type { ProviderProfile } from "../types";
import { obsidianProviderHttpClient, type ProviderHttpClient } from "./http";
import type { ModelProvider, ProviderRequest, ProviderResponse } from "./types";

interface GeminiResponse {
  candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string }> } }>;
}

interface GeminiContent {
  role: "user" | "model";
  parts: Array<{ text: string }>;
}

export class GeminiProvider implements ModelProvider {
  id: string;

  constructor(public profile: ProviderProfile, private httpClient: ProviderHttpClient = obsidianProviderHttpClient) {
    this.id = profile.id;
  }

  async complete(request: ProviderRequest): Promise<ProviderResponse> {
    const systemText = request.messages
      .filter((message) => message.role === "system")
      .map((message) => message.content)
      .join("\n\n");
    const contents: GeminiContent[] = request.messages
      .filter((message) => message.role !== "system")
      .map((message) => ({
        role: message.role === "assistant" ? "model" : "user",
        parts: [{ text: message.content }]
      }));
    const body = {
      ...(systemText ? { systemInstruction: { parts: [{ text: systemText }] } } : {}),
      contents
    };
    const result = await this.httpClient.postJson<GeminiResponse>(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(request.model)}:generateContent`,
      { "x-goog-api-key": this.profile.apiKey },
      body
    );

    const candidate = result.candidates?.[0];
    const text = candidate?.content?.parts?.map((part) => part.text ?? "").join("");
    if (!text?.trim()) {
      const reason = candidate?.finishReason ? ` (finishReason: ${candidate.finishReason})` : "";
      throw new Error(`Gemini provider returned no text${reason}`);
    }

    return { text };
  }
}
