import type { RiverSettings } from "../types";

export const DEFAULT_SETTINGS: RiverSettings = {
  riverRoot: "River",
  language: "zh-CN",
  defaultProviderId: "openai",
  excludedPaths: ["Private", "Diary", "Finance", ".obsidian"],
  keywordResultLimit: 8,
  providers: [
    {
      id: "openai",
      type: "openai-compatible",
      name: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "",
      defaultModel: "gpt-4.1"
    },
    {
      id: "anthropic",
      type: "anthropic",
      name: "Anthropic",
      apiKey: "",
      defaultModel: "claude-3-7-sonnet-latest"
    },
    {
      id: "gemini",
      type: "gemini",
      name: "Gemini",
      apiKey: "",
      defaultModel: "gemini-2.0-flash"
    }
  ]
};
