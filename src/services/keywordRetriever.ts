import type { ContextSource } from "../types";

export interface SearchableNote {
  path: string;
  title: string;
  content: string;
}

export function keywordSearch(
  notes: SearchableNote[],
  query: string,
  excludedPaths: string[],
  limit: number
): ContextSource[] {
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .map((term) => term.trim())
    .filter(Boolean);

  if (terms.length === 0 || limit <= 0) {
    return [];
  }

  return notes
    .filter((note) => !isExcludedPath(note.path, excludedPaths))
    .map((note) => {
      const title = note.title.toLowerCase();
      const path = note.path.toLowerCase();
      const content = note.content.toLowerCase();
      const score = terms.reduce((total, term) => {
        const titleHit = title.includes(term) ? 5 : 0;
        const pathHit = path.includes(term) ? 3 : 0;
        const bodyHit = content.includes(term) ? 1 : 0;
        return total + titleHit + pathHit + bodyHit;
      }, 0);

      return {
        path: note.path,
        title: note.title,
        score,
        excerpt: buildExcerpt(note.content, terms)
      };
    })
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path))
    .slice(0, limit);
}

function isExcludedPath(path: string, excludedPaths: string[]): boolean {
  const normalizedPath = normalizePath(path);

  return excludedPaths.some((excluded) => {
    const normalizedExcluded = normalizePath(excluded);
    return normalizedExcluded.length > 0 && (normalizedPath === normalizedExcluded || normalizedPath.startsWith(`${normalizedExcluded}/`));
  });
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
}

function buildExcerpt(content: string, terms: string[]): string {
  const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const match = lines.find((line) => terms.some((term) => line.toLowerCase().includes(term)));
  return (match ?? lines[0] ?? "").slice(0, 220);
}
