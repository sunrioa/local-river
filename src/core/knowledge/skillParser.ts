import type { RiverKnowledgeNote } from "./contextFiles";
import type { RiverSkill } from "./skill";

export function parseSkillDocuments(notes: RiverKnowledgeNote[]): RiverSkill[] {
  return notes
    .filter((note) => isSkillPath(note.path))
    .map((note) => parseSkillDocument(note))
    .sort((a, b) => (a.sourcePath ?? "").localeCompare(b.sourcePath ?? ""));
}

function parseSkillDocument(note: RiverKnowledgeNote): RiverSkill {
  const { frontmatter, body } = splitFrontmatter(note.content);
  const metadata = parseFrontmatter(frontmatter);
  const name = metadata.name || note.title || stripMarkdownExtension(basename(note.path));

  return {
    id: slugify(stripMarkdownExtension(note.path)),
    name,
    description: metadata.description || "",
    triggers: parseTriggers(metadata.triggers),
    body: body.trim(),
    sourcePath: note.path
  };
}

function splitFrontmatter(markdown: string): { frontmatter: string; body: string } {
  const normalized = markdown.replace(/\r\n?/g, "\n");

  if (!normalized.startsWith("---\n")) {
    return {
      frontmatter: "",
      body: normalized
    };
  }

  const closingIndex = normalized.indexOf("\n---", 4);

  if (closingIndex === -1) {
    return {
      frontmatter: "",
      body: normalized
    };
  }

  const bodyStart = normalized.indexOf("\n", closingIndex + 4);

  return {
    frontmatter: normalized.slice(4, closingIndex).trim(),
    body: bodyStart === -1 ? "" : normalized.slice(bodyStart + 1)
  };
}

function parseFrontmatter(frontmatter: string): Record<string, string> {
  const metadata: Record<string, string> = {};

  for (const line of frontmatter.split("\n")) {
    const match = line.match(/^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/);

    if (match) {
      metadata[match[1].toLowerCase()] = match[2].trim();
    }
  }

  return metadata;
}

function parseTriggers(value: string | undefined): string[] {
  if (!value) {
    return [];
  }

  return value
    .split(",")
    .map((trigger) => trigger.trim())
    .filter(Boolean);
}

function isSkillPath(path: string): boolean {
  const normalizedPath = path.normalize("NFC").replace(/\\/g, "/").toLowerCase();
  return (normalizedPath.startsWith("river_skills/") || normalizedPath.includes("/river_skills/")) && normalizedPath.endsWith(".md");
}

function basename(path: string): string {
  const normalizedPath = path.replace(/\\/g, "/");
  return normalizedPath.split("/").pop() ?? normalizedPath;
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

  return slug || "river-skill";
}
