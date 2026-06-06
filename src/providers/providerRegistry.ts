import type { ProviderProfile } from "../types";
import { AnthropicProvider } from "./anthropicProvider";
import { GeminiProvider } from "./geminiProvider";
import { OpenAICompatibleProvider } from "./openaiCompatibleProvider";
import type { ModelProvider } from "./types";

export function buildProvider(profile: ProviderProfile): ModelProvider {
  if (profile.type === "openai-compatible") {
    return new OpenAICompatibleProvider(profile);
  }
  if (profile.type === "anthropic") {
    return new AnthropicProvider(profile);
  }
  if (profile.type === "gemini") {
    return new GeminiProvider(profile);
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
