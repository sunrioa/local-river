import type { RiverDecision, RiverDecisionStatus } from "../schema/decision";

interface DecisionDraft {
  topic: string;
  fields: Record<string, string>;
}

const VALID_DECISION_STATUSES: RiverDecisionStatus[] = ["proposed", "accepted", "rejected", "superseded"];

export function parseDecisionRecords(markdown: string, path = "RIVER_DECISIONS.md"): RiverDecision[] {
  const drafts: DecisionDraft[] = [];
  let currentDraft: DecisionDraft | undefined;

  for (const line of markdown.split(/\r?\n/)) {
    const heading = line.match(/^#{2,6}\s+(.+)$/);

    if (heading) {
      currentDraft = {
        topic: heading[1].trim(),
        fields: {}
      };
      drafts.push(currentDraft);
      continue;
    }

    if (!currentDraft) {
      continue;
    }

    const field = line.match(/^\s*[-*]\s+([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/);

    if (field) {
      currentDraft.fields[field[1].toLowerCase()] = field[2].trim();
    }
  }

  return drafts
    .filter((draft) => draft.topic.length > 0)
    .map((draft) => buildDecisionRecord(draft, path));
}

function buildDecisionRecord(draft: DecisionDraft, path: string): RiverDecision {
  const status = parseDecisionStatus(draft.fields.status);
  const sourceThreadId = draft.fields.thread || draft.fields.sourcethreadid || path;
  const created = draft.fields.created || path;
  const decision: RiverDecision = {
    id: `${slugify(stripMarkdownExtension(path))}-${slugify(draft.topic)}`,
    status,
    topic: draft.topic,
    decision: draft.fields.decision || "",
    reason: draft.fields.reason || "",
    sourceThreadId,
    created
  };

  if (draft.fields.updated) {
    decision.updated = draft.fields.updated;
  }

  if (draft.fields.approvedby) {
    decision.approvedBy = draft.fields.approvedby;
  }

  if (draft.fields.supersedes) {
    decision.supersedes = draft.fields.supersedes;
  }

  return decision;
}

function parseDecisionStatus(value: string | undefined): RiverDecisionStatus {
  const normalized = value?.trim().toLowerCase();
  return VALID_DECISION_STATUSES.includes(normalized as RiverDecisionStatus) ? (normalized as RiverDecisionStatus) : "proposed";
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

  return slug || "decision";
}
