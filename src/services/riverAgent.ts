import type { RiverTurn } from "../types";
import type { ModelProvider } from "../providers/types";
import { buildRiverMessages, sanitizeRiverSources } from "./contextBuilder";

export interface RunRiverInput {
  provider: ModelProvider;
  model: string;
  threadMarkdown: string;
  prompt: string;
  timestamp: string;
  sources: RiverTurn["sources"];
}

export async function runRiver(input: RunRiverInput): Promise<RiverTurn> {
  const sanitizedSources = sanitizeRiverSources(input.sources);
  const messages = buildRiverMessages({
    threadMarkdown: input.threadMarkdown,
    prompt: input.prompt,
    sources: input.sources
  });
  const response = await input.provider.complete({
    model: input.model,
    messages,
    sources: sanitizedSources
  });

  return {
    timestamp: input.timestamp,
    providerId: input.provider.id,
    model: input.model,
    prompt: input.prompt,
    response: response.text,
    sources: sanitizedSources
  };
}
