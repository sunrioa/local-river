export type RiverProjectContextFileKind = "river" | "agent" | "claude" | "memory" | "decisions" | "skill" | "other";

export interface RiverKnowledgeNote {
  path: string;
  title: string;
  content: string;
}

export interface RiverProjectContextFile {
  path: string;
  title: string;
  content: string;
  kind: RiverProjectContextFileKind;
  priority: number;
}

interface ContextFileMatch {
  kind: RiverProjectContextFileKind;
  priority: number;
}

const CONTEXT_FILE_RULES: Array<{ name: string; kind: RiverProjectContextFileKind; priority: number }> = [
  { name: "RIVER.md", kind: "river", priority: 10 },
  { name: ".river.md", kind: "river", priority: 11 },
  { name: ".hermes.md", kind: "river", priority: 12 },
  { name: "AGENTS.md", kind: "agent", priority: 20 },
  { name: "CLAUDE.md", kind: "claude", priority: 30 },
  { name: "RIVER_MEMORY.md", kind: "memory", priority: 40 },
  { name: "RIVER_DECISIONS.md", kind: "decisions", priority: 50 }
];

export function findProjectContextFiles(notes: RiverKnowledgeNote[]): RiverProjectContextFile[] {
  return notes
    .map((note) => {
      const match = matchProjectContextFile(note.path);

      if (!match) {
        return undefined;
      }

      return {
        path: note.path,
        title: note.title,
        content: note.content,
        kind: match.kind,
        priority: match.priority
      };
    })
    .filter((file): file is RiverProjectContextFile => file !== undefined)
    .sort((a, b) => a.priority - b.priority || a.path.localeCompare(b.path));
}

function matchProjectContextFile(path: string): ContextFileMatch | undefined {
  const normalizedPath = normalizePath(path);
  const basename = normalizedPath.split("/").pop() ?? "";
  const canonicalRule = CONTEXT_FILE_RULES.find((rule) => basename.toLowerCase() === rule.name.toLowerCase());

  if (canonicalRule) {
    return {
      kind: canonicalRule.kind,
      priority: canonicalRule.priority
    };
  }

  if (isSkillPath(normalizedPath) && basename.toLowerCase().endsWith(".md")) {
    return {
      kind: "skill",
      priority: 60
    };
  }

  return undefined;
}

function normalizePath(path: string): string {
  return path.normalize("NFC").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
}

function isSkillPath(path: string): boolean {
  const normalizedPath = path.toLowerCase();
  return normalizedPath.startsWith("river_skills/") || normalizedPath.includes("/river_skills/");
}
