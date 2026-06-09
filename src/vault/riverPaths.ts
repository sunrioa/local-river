import { normalizePath } from "obsidian";

export interface RiverPaths {
  root: string;
  channels: string;
  defaultChannel: string;
  threads: string;
  decisions: string;
  actions: string;
  openActions: string;
  doneActions: string;
  patterns: string;
  patternCandidates: string;
  approvedPatterns: string;
  settings: string;
}

export function buildRiverPaths(root: string): RiverPaths {
  const normalizedRoot = normalizePath(root || "River");
  return {
    root: normalizedRoot,
    channels: normalizePath(`${normalizedRoot}/Channels`),
    defaultChannel: normalizePath(`${normalizedRoot}/Channels/default.md`),
    threads: normalizePath(`${normalizedRoot}/Threads`),
    decisions: normalizePath(`${normalizedRoot}/Decisions`),
    actions: normalizePath(`${normalizedRoot}/Actions`),
    openActions: normalizePath(`${normalizedRoot}/Actions/open.md`),
    doneActions: normalizePath(`${normalizedRoot}/Actions/done.md`),
    patterns: normalizePath(`${normalizedRoot}/Patterns`),
    patternCandidates: normalizePath(`${normalizedRoot}/Patterns/candidates`),
    approvedPatterns: normalizePath(`${normalizedRoot}/Patterns/approved`),
    settings: normalizePath(`${normalizedRoot}/Settings`)
  };
}

export function slugifyTitle(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}
