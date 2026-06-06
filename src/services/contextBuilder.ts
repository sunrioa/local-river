import type { ContextSource } from "../types";
import type { ProviderMessage } from "../providers/types";

export interface BuildRiverMessagesInput {
  threadMarkdown: string;
  prompt: string;
  sources: ContextSource[];
}

export function buildRiverMessages(input: BuildRiverMessagesInput): ProviderMessage[] {
  const sourceText = input.sources
    .map((source, index) => `Source ${index + 1}: ${source.title}\nPath: ${source.path}\nScore: ${source.score}\nExcerpt: ${source.excerpt}`)
    .join("\n\n");

  return [
    {
      role: "system",
      content:
        "You are River inside Obsidian. Work on the current task thread. Keep decisions, actions, constraints, and reusable patterns explicit. Cite the provided source paths when using Vault context."
    },
    {
      role: "user",
      content: `Current task thread:\n\n${input.threadMarkdown}\n\nRetrieved Vault context:\n\n${sourceText || "No retrieved sources."}\n\nUser request:\n\n${input.prompt}`
    }
  ];
}
