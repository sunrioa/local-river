import { normalizePath } from "obsidian";

export interface RiverPaths {
  root: string;
  threads: string;
  decisions: string;
  actions: string;
  openActions: string;
  doneActions: string;
  patterns: string;
  settings: string;
}

export function buildRiverPaths(root: string): RiverPaths {
  const normalizedRoot = normalizePath(root || "River");
  return {
    root: normalizedRoot,
    threads: normalizePath(`${normalizedRoot}/Threads`),
    decisions: normalizePath(`${normalizedRoot}/Decisions`),
    actions: normalizePath(`${normalizedRoot}/Actions`),
    openActions: normalizePath(`${normalizedRoot}/Actions/open.md`),
    doneActions: normalizePath(`${normalizedRoot}/Actions/done.md`),
    patterns: normalizePath(`${normalizedRoot}/Patterns`),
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
