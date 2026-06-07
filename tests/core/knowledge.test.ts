import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildContextPreview,
  findProjectContextFiles,
  parseDecisionRecords,
  parseMemoryDocument,
  parseSkillDocuments,
  type RiverContextPreview,
  type RiverProjectContextFile
} from "../../src/core";

describe("River Core lightweight knowledge layer", () => {
  it("discovers project context files in stable priority order", () => {
    const files = findProjectContextFiles([
      { path: "Notes/random.md", title: "Random", content: "ignore" },
      { path: "Project/RIVER_SKILLS/review.md", title: "Review", content: "skill" },
      { path: "Project/CLAUDE.md", title: "Claude", content: "claude rules" },
      { path: "Project/RIVER_MEMORY.md", title: "Memory", content: "memory" },
      { path: "Project/RIVER.md", title: "River", content: "project rules" },
      { path: "Project/AGENTS.md", title: "Agents", content: "agent rules" },
      { path: "Project/RIVER_DECISIONS.md", title: "Decisions", content: "decisions" }
    ]);

    expect(files.map((file) => [file.kind, file.path, file.priority])).toEqual([
      ["river", "Project/RIVER.md", 10],
      ["agent", "Project/AGENTS.md", 20],
      ["claude", "Project/CLAUDE.md", 30],
      ["memory", "Project/RIVER_MEMORY.md", 40],
      ["decisions", "Project/RIVER_DECISIONS.md", 50],
      ["skill", "Project/RIVER_SKILLS/review.md", 60]
    ]);
  });

  it("parses compact memory facts from Markdown bullets", () => {
    const memory = parseMemoryDocument(
      [
        "# River Memory",
        "",
        "- Billing schema changes require ADR approval",
        "- [ ] This task checkbox should stay out of long-term memory",
        "- Review prompts should cite source paths"
      ].join("\n"),
      {
        path: "Project/RIVER_MEMORY.md",
        updated: "2026-06-07T00:00:00.000Z",
        scope: "project",
        maxCharacters: 2000
      }
    );

    expect(memory).toEqual({
      id: "project-river-memory",
      scope: "project",
      maxCharacters: 2000,
      facts: [
        {
          id: "project-river-memory-fact-1",
          text: "Billing schema changes require ADR approval",
          source: "Project/RIVER_MEMORY.md",
          updated: "2026-06-07T00:00:00.000Z"
        },
        {
          id: "project-river-memory-fact-2",
          text: "Review prompts should cite source paths",
          source: "Project/RIVER_MEMORY.md",
          updated: "2026-06-07T00:00:00.000Z"
        }
      ]
    });
  });

  it("parses decision records from heading sections", () => {
    const decisions = parseDecisionRecords(
      [
        "# River Decisions",
        "",
        "## Provider selection",
        "- status: accepted",
        "- decision: Select provider per task thread",
        "- reason: Teams use different models for different jobs",
        "- thread: thread-provider-selection",
        "- created: 2026-06-07T00:00:00.000Z",
        "- approvedBy: elaina",
        "",
        "## RAG default",
        "- status: proposed",
        "- decision: Keep embeddings optional",
        "- reason: Keyword retrieval is easier to inspect"
      ].join("\n"),
      "Project/RIVER_DECISIONS.md"
    );

    expect(decisions).toEqual([
      {
        id: "project-river-decisions-provider-selection",
        status: "accepted",
        topic: "Provider selection",
        decision: "Select provider per task thread",
        reason: "Teams use different models for different jobs",
        sourceThreadId: "thread-provider-selection",
        created: "2026-06-07T00:00:00.000Z",
        approvedBy: "elaina"
      },
      {
        id: "project-river-decisions-rag-default",
        status: "proposed",
        topic: "RAG default",
        decision: "Keep embeddings optional",
        reason: "Keyword retrieval is easier to inspect",
        sourceThreadId: "Project/RIVER_DECISIONS.md",
        created: "Project/RIVER_DECISIONS.md"
      }
    ]);
  });

  it("parses River skill documents with frontmatter triggers and Markdown body", () => {
    const skills = parseSkillDocuments([
      {
        path: "Project/RIVER_SKILLS/review-codex.md",
        title: "Review Codex",
        content: [
          "---",
          "name: Review Codex Work",
          "description: Review an AI coding session before merge",
          "triggers: codex, code review, tests",
          "---",
          "",
          "Check changed files, test output, and project decisions."
        ].join("\n")
      },
      {
        path: "Project/RIVER.md",
        title: "River",
        content: "not a skill"
      }
    ]);

    expect(skills).toEqual([
      {
        id: "project-river-skills-review-codex",
        name: "Review Codex Work",
        description: "Review an AI coding session before merge",
        triggers: ["codex", "code review", "tests"],
        body: "Check changed files, test output, and project decisions.",
        sourcePath: "Project/RIVER_SKILLS/review-codex.md"
      }
    ]);
  });

  it("recognizes root-level RIVER_SKILLS documents", () => {
    const contextFiles = findProjectContextFiles([
      {
        path: "RIVER_SKILLS/review.md",
        title: "Review",
        content: "Review agent output"
      }
    ]);
    const skills = parseSkillDocuments([
      {
        path: "RIVER_SKILLS/review.md",
        title: "Review",
        content: "Review agent output"
      }
    ]);

    expect(contextFiles.map((file) => file.kind)).toEqual(["skill"]);
    expect(skills.map((skill) => skill.id)).toEqual(["river-skills-review"]);
  });

  it("builds an inspectable context preview with per-section limits and omitted counts", () => {
    const projectContextFiles: RiverProjectContextFile[] = [
      { path: "RIVER.md", title: "River", content: "Use visible task threads.", kind: "river", priority: 10 },
      { path: "AGENTS.md", title: "Agents", content: "Agents must report tests.", kind: "agent", priority: 20 }
    ];
    const preview: RiverContextPreview = buildContextPreview({
      threadMarkdown: "# Thread\nCurrent provider routing task",
      prompt: "How should River route providers?",
      projectContextFiles,
      memoryDocuments: [
        {
          id: "memory",
          scope: "project",
          maxCharacters: 4000,
          facts: [
            {
              id: "fact-1",
              text: "Provider selection is per task",
              source: "RIVER_MEMORY.md",
              updated: "2026-06-07T00:00:00.000Z"
            },
            {
              id: "fact-2",
              text: "Reviewer guidance must be auditable",
              source: "RIVER_MEMORY.md",
              updated: "2026-06-07T00:00:00.000Z"
            }
          ]
        }
      ],
      decisions: [
        {
          id: "decision-1",
          status: "accepted",
          topic: "Provider routing",
          decision: "Choose provider per task thread",
          reason: "Different jobs need different models",
          sourceThreadId: "thread-1",
          created: "2026-06-07T00:00:00.000Z"
        }
      ],
      skills: [
        {
          id: "skill-1",
          name: "Review Codex Work",
          description: "Review coding sessions",
          triggers: ["codex"],
          body: "Check diff and tests.",
          sourcePath: "RIVER_SKILLS/review-codex.md"
        }
      ],
      keywordSources: [
        {
          path: "Docs/provider-routing.md",
          title: "Provider Routing",
          score: 7,
          excerpt: "Provider routing is selected per thread."
        },
        {
          path: "Docs/ignored.md",
          title: "Ignored",
          score: 1,
          excerpt: "This should be omitted by the limit."
        }
      ],
      limits: {
        maxProjectContextFiles: 1,
        maxMemoryFacts: 1,
        maxDecisions: 1,
        maxSkills: 1,
        maxKeywordSources: 1,
        maxThreadCharacters: 12,
        maxPromptCharacters: 18,
        maxContentCharacters: 24
      }
    });

    expect(preview.threadExcerpt).toBe("# Thread\nCur... [truncated]");
    expect(preview.promptExcerpt).toBe("How should River r... [truncated]");
    expect(preview.projectContextFiles).toEqual([
      {
        path: "RIVER.md",
        title: "River",
        kind: "river",
        priority: 10,
        excerpt: "Use visible task threads... [truncated]"
      }
    ]);
    expect(preview.memoryFacts).toEqual([
      {
        id: "fact-1",
        text: "Provider selection is pe... [truncated]",
        source: "RIVER_MEMORY.md",
        updated: "2026-06-07T00:00:00.000Z"
      }
    ]);
    expect(preview.counts).toEqual({
      projectContextFiles: { included: 1, omitted: 1 },
      memoryFacts: { included: 1, omitted: 1 },
      decisions: { included: 1, omitted: 0 },
      skills: { included: 1, omitted: 0 },
      keywordSources: { included: 1, omitted: 1 }
    });
  });

  it("keeps knowledge modules pure from Obsidian and service dependencies", () => {
    const files = listTypeScriptFiles(join(process.cwd(), "src", "core", "knowledge"));
    const forbiddenImportPattern = /from\s+["'](?:obsidian|\.\.\/services|\.\.\/\.\.\/services|\.\.\/vault|\.\.\/\.\.\/vault|\.\.\/ui|\.\.\/\.\.\/ui)/;
    const violations = files
      .map((file) => ({
        file,
        source: readFileSync(file, "utf8")
      }))
      .filter(({ source }) => forbiddenImportPattern.test(source))
      .map(({ file }) => file);

    expect(violations).toEqual([]);
  });
});

function listTypeScriptFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      return listTypeScriptFiles(path);
    }

    return entry.isFile() && entry.name.endsWith(".ts") ? [path] : [];
  });
}
