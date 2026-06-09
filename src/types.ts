export type ProviderType = "openai-compatible" | "anthropic" | "gemini";
export type RiverLanguage = "zh-CN" | "en";

export interface ProviderProfile {
  id: string;
  type: ProviderType;
  name: string;
  baseUrl?: string;
  apiKey: string;
  defaultModel: string;
}

export interface RiverSettings {
  riverRoot: string;
  language: RiverLanguage;
  defaultProviderId: string;
  excludedPaths: string[];
  keywordResultLimit: number;
  providers: ProviderProfile[];
}

export interface TaskThreadMeta {
  title: string;
  status: "active" | "waiting" | "blocked" | "closed";
  providerId: string;
  model: string;
  created: string;
  updated: string;
  channelId?: string;
}

export interface RiverTurn {
  timestamp: string;
  providerId: string;
  model: string;
  prompt: string;
  response: string;
  sources: ContextSource[];
}

export interface ContextSource {
  path: string;
  title: string;
  score: number;
  excerpt: string;
}
