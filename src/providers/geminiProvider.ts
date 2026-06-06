import type { ProviderProfile } from "../types";
import { postJson } from "./http";
import type { ModelProvider, ProviderRequest, ProviderResponse } from "./types";

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}

export class GeminiProvider implements ModelProvider {
  id: string;

  constructor(public profile: ProviderProfile) {
    this.id = profile.id;
  }

  async complete(request: ProviderRequest): Promise<ProviderResponse> {
    const prompt = request.messages.map((message) => `${message.role.toUpperCase()}:\n${message.content}`).join("\n\n");
    const result = await postJson<GeminiResponse>(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(request.model)}:generateContent?key=${encodeURIComponent(this.profile.apiKey)}`,
      {},
      { contents: [{ parts: [{ text: prompt }] }] }
    );

    return { text: result.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "" };
  }
}
