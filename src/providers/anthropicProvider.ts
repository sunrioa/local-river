import type { ProviderProfile } from "../types";
import { obsidianProviderHttpClient, type ProviderHttpClient } from "./http";
import type { ModelProvider, ProviderRequest, ProviderResponse } from "./types";

interface AnthropicResponse {
  content?: Array<{ type: string; text?: string }>;
}

export class AnthropicProvider implements ModelProvider {
  id: string;

  constructor(public profile: ProviderProfile, private httpClient: ProviderHttpClient = obsidianProviderHttpClient) {
    this.id = profile.id;
  }

  async complete(request: ProviderRequest): Promise<ProviderResponse> {
    const system = request.messages.find((message) => message.role === "system")?.content ?? "";
    const messages = request.messages.filter((message) => message.role !== "system");
    const result = await this.httpClient.postJson<AnthropicResponse>(
      "https://api.anthropic.com/v1/messages",
      {
        "x-api-key": this.profile.apiKey,
        "anthropic-version": "2023-06-01"
      },
      { model: request.model, max_tokens: 4000, system, messages }
    );

    const text = result.content
      ?.filter((item) => item.type === "text")
      .map((item) => item.text ?? "")
      .join("");
    if (!text?.trim()) {
      throw new Error("Anthropic provider returned an empty or malformed response");
    }

    return { text };
  }
}
