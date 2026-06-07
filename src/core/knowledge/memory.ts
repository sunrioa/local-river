export type RiverMemoryScope = "global" | "project" | "repo" | "thread";

export interface RiverMemoryFact {
  id: string;
  text: string;
  source: string;
  updated: string;
  confidence?: "low" | "medium" | "high";
}

export interface RiverMemoryDocument {
  id: string;
  scope: RiverMemoryScope;
  facts: RiverMemoryFact[];
  maxCharacters: number;
}

export interface ParseMemoryDocumentOptions {
  path?: string;
  updated?: string;
  scope?: RiverMemoryScope;
  maxCharacters?: number;
}

const DEFAULT_MEMORY_PATH = "RIVER_MEMORY.md";
const DEFAULT_MEMORY_MAX_CHARACTERS = 4000;

export function parseMemoryDocument(markdown: string, options: ParseMemoryDocumentOptions = {}): RiverMemoryDocument {
  const source = options.path ?? DEFAULT_MEMORY_PATH;
  const documentId = slugify(stripMarkdownExtension(source));
  const updated = options.updated ?? source;
  const facts = markdown
    .split(/\r?\n/)
    .map((line) => parseFactText(line))
    .filter((text): text is string => text !== undefined)
    .map((text, index) => ({
      id: `${documentId}-fact-${index + 1}`,
      text,
      source,
      updated
    }));

  return {
    id: documentId,
    scope: options.scope ?? "project",
    facts,
    maxCharacters: options.maxCharacters ?? DEFAULT_MEMORY_MAX_CHARACTERS
  };
}

function parseFactText(line: string): string | undefined {
  const match = line.match(/^\s*[-*]\s+(.*)$/);

  if (!match) {
    return undefined;
  }

  const text = match[1].trim();

  if (/^\[[ xX]\]\s+/.test(text)) {
    return undefined;
  }

  return text.length > 0 ? text : undefined;
}

function stripMarkdownExtension(path: string): string {
  return path.replace(/\.md$/i, "");
}

function slugify(value: string): string {
  const slug = value
    .normalize("NFC")
    .replace(/\\/g, "/")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\.md$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "river-memory";
}
