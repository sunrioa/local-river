import type { ProviderProfile } from "../types";
import { obsidianProviderHttpClient, type ProviderHttpClient } from "./http";
import type { ModelProvider, ProviderRequest, ProviderResponse } from "./types";

interface OpenAIResponse {
  choices?: Array<{ message?: { content?: string } }>;
}

export class OpenAICompatibleProvider implements ModelProvider {
  id: string;

  constructor(public profile: ProviderProfile, private httpClient: ProviderHttpClient = obsidianProviderHttpClient) {
    this.id = profile.id;
  }

  async complete(request: ProviderRequest): Promise<ProviderResponse> {
    const baseUrl = this.profile.baseUrl ?? "https://api.openai.com/v1";
    const result = await this.httpClient.postJson<OpenAIResponse>(
      `${baseUrl.replace(/\/$/, "")}/chat/completions`,
      { Authorization: `Bearer ${this.profile.apiKey}` },
      { model: request.model, messages: request.messages }
    );

    const text = result.choices?.[0]?.message?.content;
    if (!text?.trim()) {
      throw new Error("OpenAI-compatible provider returned an empty or malformed response");
    }

    return { text };
  }
}
