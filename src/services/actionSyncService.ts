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

      const body = actions.map((action) => `${action.raw}\n  - source: [[${source.path}|${source.title}]]`).join("\n");
      return `## [[${source.path}|${source.title}]]\n\n${body}`;
    })
    .filter(Boolean);

  return `# Open Actions\n\n${sections.join("\n\n")}\n`;
}
