import type { ProviderProfile } from "../types";
import { postJson } from "./http";
import type { ModelProvider, ProviderRequest, ProviderResponse } from "./types";

interface OpenAIResponse {
  choices?: Array<{ message?: { content?: string } }>;
}

export class OpenAICompatibleProvider implements ModelProvider {
  id: string;

  constructor(public profile: ProviderProfile) {
    this.id = profile.id;
  }

  async complete(request: ProviderRequest): Promise<ProviderResponse> {
    const baseUrl = this.profile.baseUrl ?? "https://api.openai.com/v1";
    const result = await postJson<OpenAIResponse>(
      `${baseUrl.replace(/\/$/, "")}/chat/completions`,
      { Authorization: `Bearer ${this.profile.apiKey}` },
      { model: request.model, messages: request.messages }
    );

    return { text: result.choices?.[0]?.message?.content ?? "" };
  }
}
