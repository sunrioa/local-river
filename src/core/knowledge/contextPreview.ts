import type { ContextSource } from "../../types";
import type { RiverDecision } from "../schema/decision";
import type { RiverProjectContextFile, RiverProjectContextFileKind } from "./contextFiles";
import type { RiverMemoryDocument, RiverMemoryFact } from "./memory";
import type { RiverSkill } from "./skill";

export interface RiverContextPreviewLimits {
  maxProjectContextFiles?: number;
  maxMemoryFacts?: number;
  maxDecisions?: number;
  maxSkills?: number;
  maxKeywordSources?: number;
  maxThreadCharacters?: number;
  maxPromptCharacters?: number;
  maxContentCharacters?: number;
}

export interface RiverContextPreviewInput {
  threadMarkdown: string;
  prompt: string;
  projectContextFiles?: RiverProjectContextFile[];
  memoryDocuments?: RiverMemoryDocument[];
  decisions?: RiverDecision[];
  skills?: RiverSkill[];
  keywordSources?: ContextSource[];
  limits?: RiverContextPreviewLimits;
}

export interface RiverContextPreviewProjectFile {
  path: string;
  title: string;
  kind: RiverProjectContextFileKind;
  priority: number;
  excerpt: string;
}

export interface RiverContextPreviewSkill {
  id: string;
  name: string;
  description: string;
  triggers: string[];
  sourcePath?: string;
  excerpt: string;
}

export interface RiverContextPreviewCount {
  included: number;
  omitted: number;
}

export interface RiverContextPreview {
  threadExcerpt: string;
  promptExcerpt: string;
  projectContextFiles: RiverContextPreviewProjectFile[];
  memoryFacts: RiverMemoryFact[];
  decisions: RiverDecision[];
  skills: RiverContextPreviewSkill[];
  keywordSources: ContextSource[];
  counts: {
    projectContextFiles: RiverContextPreviewCount;
    memoryFacts: RiverContextPreviewCount;
    decisions: RiverContextPreviewCount;
    skills: RiverContextPreviewCount;
    keywordSources: RiverContextPreviewCount;
  };
}

const DEFAULT_LIMITS: Required<RiverContextPreviewLimits> = {
  maxProjectContextFiles: 8,
  maxMemoryFacts: 12,
  maxDecisions: 8,
  maxSkills: 6,
  maxKeywordSources: 8,
  maxThreadCharacters: 20000,
  maxPromptCharacters: 4000,
  maxContentCharacters: 1200
};

export function buildContextPreview(input: RiverContextPreviewInput): RiverContextPreview {
  const limits = normalizeLimits(input.limits);
  const projectContextFiles = limitItems(input.projectContextFiles ?? [], limits.maxProjectContextFiles);
  const memoryFacts = limitItems(flattenMemoryFacts(input.memoryDocuments ?? []), limits.maxMemoryFacts);
  const decisions = limitItems(input.decisions ?? [], limits.maxDecisions);
  const skills = limitItems(input.skills ?? [], limits.maxSkills);
  const keywordSources = limitItems(input.keywordSources ?? [], limits.maxKeywordSources);

  return {
    threadExcerpt: truncateText(input.threadMarkdown, limits.maxThreadCharacters),
    promptExcerpt: truncateText(input.prompt, limits.maxPromptCharacters),
    projectContextFiles: projectContextFiles.items.map((file) => ({
      path: file.path,
      title: file.title,
      kind: file.kind,
      priority: file.priority,
      excerpt: truncateText(file.content, limits.maxContentCharacters)
    })),
    memoryFacts: memoryFacts.items.map((fact) => ({
      ...fact,
      text: truncateText(fact.text, limits.maxContentCharacters)
    })),
    decisions: decisions.items.map((decision) => ({
      ...decision,
      decision: truncateText(decision.decision, limits.maxContentCharacters),
      reason: truncateText(decision.reason, limits.maxContentCharacters)
    })),
    skills: skills.items.map((skill) => ({
      id: skill.id,
      name: skill.name,
      description: truncateText(skill.description, limits.maxContentCharacters),
      triggers: skill.triggers,
      sourcePath: skill.sourcePath,
      excerpt: truncateText(skill.body, limits.maxContentCharacters)
    })),
    keywordSources: keywordSources.items.map((source) => ({
      ...source,
      excerpt: truncateText(source.excerpt, limits.maxContentCharacters)
    })),
    counts: {
      projectContextFiles: projectContextFiles.count,
      memoryFacts: memoryFacts.count,
      decisions: decisions.count,
      skills: skills.count,
      keywordSources: keywordSources.count
    }
  };
}

function flattenMemoryFacts(documents: RiverMemoryDocument[]): RiverMemoryFact[] {
  return documents.flatMap((document) => document.facts);
}

function limitItems<T>(items: T[], maxItems: number): { items: T[]; count: RiverContextPreviewCount } {
  const included = items.slice(0, maxItems);

  return {
    items: included,
    count: {
      included: included.length,
      omitted: Math.max(0, items.length - included.length)
    }
  };
}

function normalizeLimits(limits: RiverContextPreviewLimits | undefined): Required<RiverContextPreviewLimits> {
  return {
    maxProjectContextFiles: normalizeLimit(limits?.maxProjectContextFiles, DEFAULT_LIMITS.maxProjectContextFiles),
    maxMemoryFacts: normalizeLimit(limits?.maxMemoryFacts, DEFAULT_LIMITS.maxMemoryFacts),
    maxDecisions: normalizeLimit(limits?.maxDecisions, DEFAULT_LIMITS.maxDecisions),
    maxSkills: normalizeLimit(limits?.maxSkills, DEFAULT_LIMITS.maxSkills),
    maxKeywordSources: normalizeLimit(limits?.maxKeywordSources, DEFAULT_LIMITS.maxKeywordSources),
    maxThreadCharacters: normalizeLimit(limits?.maxThreadCharacters, DEFAULT_LIMITS.maxThreadCharacters),
    maxPromptCharacters: normalizeLimit(limits?.maxPromptCharacters, DEFAULT_LIMITS.maxPromptCharacters),
    maxContentCharacters: normalizeLimit(limits?.maxContentCharacters, DEFAULT_LIMITS.maxContentCharacters)
  };
}

function normalizeLimit(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback;
}

function truncateText(value: string, maxCharacters: number): string {
  const characters = Array.from(value);
  return characters.length > maxCharacters ? `${characters.slice(0, maxCharacters).join("")}... [truncated]` : value;
}
