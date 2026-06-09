import type { ProviderProfile } from "../types";
import { AnthropicProvider } from "./anthropicProvider";
import { GeminiProvider } from "./geminiProvider";
import type { ProviderHttpClient } from "./http";
import { OpenAICompatibleProvider } from "./openaiCompatibleProvider";
import type { ModelProvider } from "./types";

export interface BuildProviderOptions {
  httpClient?: ProviderHttpClient;
}

export function buildProvider(profile: ProviderProfile, options: BuildProviderOptions = {}): ModelProvider {
  if (profile.type === "openai-compatible") {
    return new OpenAICompatibleProvider(profile, options.httpClient);
  }
  if (profile.type === "anthropic") {
    return new AnthropicProvider(profile, options.httpClient);
  }
  if (profile.type === "gemini") {
    return new GeminiProvider(profile, options.httpClient);
  }

  throw new Error(`Unsupported provider type: ${String(profile.type)}`);
}

export function findProviderProfile(profiles: ProviderProfile[], providerId: string): ProviderProfile {
  const profile = profiles.find((candidate) => candidate.id === providerId);
  if (!profile) {
    throw new Error(`Provider not found: ${providerId}`);
  }

  return profile;
}
