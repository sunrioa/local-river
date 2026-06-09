import type { ContextSource, RiverLanguage } from "../../../src/types";
import { appendRiverTurn, appendTimelineEvent, updateTaskThreadProvider } from "../../../src/markdown/taskThreadMarkdown";
import type { RiverThreadTimelineEvent } from "../../../src/core/schema/timeline";
import { syncOpenActionsMarkdown } from "../../../src/core/actions/openActions";
import type { RiverGuiVaultIndex } from "./guiVaultAdapter";

export interface PersistGuiRiverTurnInput {
  index: RiverGuiVaultIndex;
  threadPath: string;
  prompt: string;
  response: string;
  providerId: string;
  model: string;
  sources: ContextSource[];
  language: RiverLanguage;
}

export interface PersistGuiTaskProviderInput {
  index: RiverGuiVaultIndex;
  threadPath: string;
  providerId: string;
  model: string;
  updated?: string;
}

export interface PersistGuiTimelineEventInput {
  index: RiverGuiVaultIndex;
  threadPath: string;
  event: RiverThreadTimelineEvent;
}

export async function persistGuiRiverTurn(input: PersistGuiRiverTurnInput): Promise<string | undefined> {
  const thread = input.index.threads.find((candidate) => candidate.path === input.threadPath);
  const writer = input.index.threadWriters?.[input.threadPath];
  if (!thread || !writer) {
    return undefined;
  }

  const markdown = appendRiverTurn(
    thread.content,
    {
      timestamp: new Date().toISOString(),
      providerId: input.providerId,
      model: input.model,
      prompt: input.prompt,
      response: input.response,
      sources: input.sources
    },
    input.language
  );
  await writer.writeMarkdown(markdown);
  return markdown;
}

export async function persistGuiTaskProvider(input: PersistGuiTaskProviderInput): Promise<string | undefined> {
  const thread = input.index.threads.find((candidate) => candidate.path === input.threadPath);
  const writer = input.index.threadWriters?.[input.threadPath];
  if (!thread || !writer) {
    return undefined;
  }

  const markdown = updateTaskThreadProvider(thread.content, input.providerId, input.model, input.updated ?? new Date().toISOString().slice(0, 10));
  await writer.writeMarkdown(markdown);
  return markdown;
}

export async function persistGuiTimelineEvent(input: PersistGuiTimelineEventInput): Promise<string | undefined> {
  const thread = input.index.threads.find((candidate) => candidate.path === input.threadPath);
  const writer = input.index.threadWriters?.[input.threadPath];
  if (!thread || !writer) {
    return undefined;
  }

  const markdown = appendTimelineEvent(thread.content, input.event);
  await writer.writeMarkdown(markdown);
  return markdown;
}

export async function syncGuiOpenActionsIndex(index: RiverGuiVaultIndex, language: RiverLanguage): Promise<string | undefined> {
  if (!index.actionIndexWriter) {
    return undefined;
  }

  const markdown = syncOpenActionsMarkdown(
    index.threads.map((thread) => ({
      path: thread.path,
      title: thread.title,
      markdown: thread.content
    })),
    language
  );
  await index.actionIndexWriter.writeMarkdown(markdown);
  return markdown;
}
