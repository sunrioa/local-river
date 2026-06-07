import {
  buildContextPreview,
  type RiverContextPreview
} from "../../../src/core/knowledge/contextPreview";
import { findProjectContextFiles } from "../../../src/core/knowledge/contextFiles";
import { parseDecisionRecords } from "../../../src/core/knowledge/decisionParser";
import { parseMemoryDocument } from "../../../src/core/knowledge/memory";
import { parseSkillDocuments } from "../../../src/core/knowledge/skillParser";
import { keywordSearch } from "../../../src/services/keywordRetriever";
import type { RiverTuiVaultIndex } from "./vaultIndex";

export interface BuildTuiContextPreviewInput {
  index: RiverTuiVaultIndex;
  selectedThreadPath: string;
  prompt: string;
  keywordResultLimit?: number;
  excludedPaths?: string[];
}

export function buildTuiContextPreview(input: BuildTuiContextPreviewInput): RiverContextPreview {
  const selectedThread = input.index.threads.find((thread) => thread.path === input.selectedThreadPath);
  const threadMarkdown = selectedThread?.content ?? "";
  const notes = input.index.notes.filter((note) => note.path !== input.selectedThreadPath);
  const projectContextFiles = findProjectContextFiles(notes);
  const memoryDocuments = projectContextFiles
    .filter((file) => file.kind === "memory")
    .map((file) => parseMemoryDocument(file.content, { path: file.path }));
  const decisions = projectContextFiles
    .filter((file) => file.kind === "decisions")
    .flatMap((file) => parseDecisionRecords(file.content, file.path));
  const skills = parseSkillDocuments(notes);
  const keywordSources = keywordSearch(notes, input.prompt, input.excludedPaths ?? [], input.keywordResultLimit ?? 8);

  return buildContextPreview({
    threadMarkdown,
    prompt: input.prompt,
    projectContextFiles,
    memoryDocuments,
    decisions,
    skills,
    keywordSources
  });
}
