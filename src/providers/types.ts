import type { ContextSource, ProviderProfile } from "../types";

export interface ProviderMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ProviderRequest {
  model: string;
  messages: ProviderMessage[];
  sources: ContextSource[];
}

export interface ProviderResponse {
  text: string;
}

export interface ModelProvider {
  id: string;
  profile: ProviderProfile;
  complete(request: ProviderRequest): Promise<ProviderResponse>;
}
