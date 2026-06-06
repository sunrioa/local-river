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
  const terms = parseTerms(query);

  if (terms.length === 0 || limit <= 0) {
    return [];
  }

  return notes
    .filter((note) => !isExcludedPath(note.path, excludedPaths))
    .map((note) => {
      const title = normalizeSearchText(note.title);
      const path = normalizeSearchText(note.path);
      const content = normalizeSearchText(note.content);
      const termScores = terms.map((term) => scoreTerm(term, title, path, content));
      const matchedTermCount = termScores.filter((score) => score > 0).length;
      const score = termScores.reduce((total, termScore) => total + termScore, 0) + matchedTermCount * 2;

      return {
        path: note.path,
        title: note.title,
        score,
        excerpt: buildExcerpt(note.content, terms),
        matchedTermCount
      };
    })
    .filter((result) => result.score > 0)
    .sort((a, b) => b.matchedTermCount - a.matchedTermCount || b.score - a.score || a.path.localeCompare(b.path))
    .slice(0, limit)
    .map(({ matchedTermCount: _matchedTermCount, ...result }) => result);
}

function parseTerms(query: string): string[] {
  const terms = query
    .split(/\s+/)
    .flatMap((term) => normalizeQueryTerm(term).split(/\s+/))
    .filter(Boolean);

  return Array.from(new Set(terms));
}

function normalizeQueryTerm(term: string): string {
  return normalizeSearchText(term)
    .replace(/\[\[|\]\]/g, " ")
    .replace(/[^\p{L}\p{N}-]+/gu, " ")
    .trim();
}

function normalizeSearchText(text: string): string {
  return text.normalize("NFC").toLowerCase();
}

function scoreTerm(term: string, title: string, path: string, content: string): number {
  const titleHit = title.includes(term) ? 4 : 0;
  const pathHit = path.includes(term) ? 2 : 0;
  const bodyHit = content.includes(term) ? 1 : 0;
  return titleHit + pathHit + bodyHit;
}

function isExcludedPath(path: string, excludedPaths: string[]): boolean {
  const normalizedPath = normalizePath(path);

  return excludedPaths.some((excluded) => {
    const normalizedExcluded = normalizePath(excluded);
    return normalizedExcluded.length > 0 && (normalizedPath === normalizedExcluded || normalizedPath.startsWith(`${normalizedExcluded}/`));
  });
}

function normalizePath(path: string): string {
  return normalizeSearchText(path).replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
}

function buildExcerpt(content: string, terms: string[]): string {
  const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const match = lines.find((line) => terms.some((term) => normalizeSearchText(line).includes(term)));
  return Array.from(match ?? lines[0] ?? "")
    .slice(0, 220)
    .join("");
}
