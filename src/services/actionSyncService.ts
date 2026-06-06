import { extractOpenActions } from "../markdown/taskThreadMarkdown";

export interface ThreadActionSource {
  path: string;
  title: string;
  markdown: string;
}

export function syncOpenActionsMarkdown(sources: ThreadActionSource[]): string {
  const sections = sources
    .map((source) => {
      const actions = extractOpenActions(source.markdown);
      if (actions.length === 0) {
        return "";
      }

      const sourceLink = formatSourceLink(source);
      const body = actions.map((action) => `${action.raw}\n  - source: ${sourceLink}`).join("\n");
      return `## ${sourceLink}\n\n${body}`;
    })
    .filter(Boolean);

  if (sections.length === 0) {
    return "# Open Actions\n\nNo open actions.\n";
  }

  return `# Open Actions\n\n${sections.join("\n\n")}\n`;
}

function formatSourceLink(source: ThreadActionSource): string {
  return `[[${sanitizeWikilinkPart(source.path, "untitled")}|${sanitizeWikilinkPart(source.title, "Untitled")}]]`;
}

function sanitizeWikilinkPart(value: string, fallback: string): string {
  const sanitized = value
    .replace(/[\r\n]+/g, " ")
    .replace(/[|[\]]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

  return sanitized || fallback;
}
