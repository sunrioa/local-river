import type { RiverAgentCorrection, RiverAgentCorrectionMode, RiverAgentSession, RiverAgentSessionStatus, RiverAgentType } from "./schema/agentSession";

export interface AgentSessionMarkdownNote {
  path: string;
  content: string;
}

export interface CreateAgentSessionMarkdownInput {
  session: RiverAgentSession;
  corrections?: RiverAgentCorrection[];
}

const VALID_AGENT_TYPES = new Set<RiverAgentType>(["codex", "claude-code", "generic-cli"]);
const VALID_SESSION_STATUSES = new Set<RiverAgentSessionStatus>([
  "queued",
  "running",
  "waiting-review",
  "paused",
  "completed",
  "failed",
  "cancelled"
]);
const VALID_CORRECTION_MODES = new Set<RiverAgentCorrectionMode>(["comment", "inject-next-turn", "pause-for-review", "stop"]);

export function isAgentSessionMarkdownPath(path: string, riverRoot = "River"): boolean {
  const normalized = normalizePath(path);
  return normalized.startsWith(`${normalizePath(riverRoot)}/AgentSessions/`) && normalized.toLowerCase().endsWith(".md");
}

export function parseAgentSessionMarkdown(note: AgentSessionMarkdownNote): RiverAgentSession | undefined {
  const frontmatter = extractFrontmatter(note.content);
  if (!frontmatter) {
    return undefined;
  }

  const id = frontmatter.id ?? stripMarkdownExtension(note.path.split("/").pop() ?? note.path);
  const type = parseAgentType(frontmatter.agentType ?? frontmatter.type ?? "generic-cli");
  const status = parseSessionStatus(frontmatter.status ?? "queued");
  const startedAt = frontmatter.startedAt ?? frontmatter.created ?? new Date(0).toISOString();
  const updatedAt = frontmatter.updatedAt ?? frontmatter.updated ?? startedAt;
  const pid = parseOptionalNumber(frontmatter.pid);

  return {
    id,
    status,
    user: frontmatter.user ?? "",
    device: frontmatter.device ?? "",
    repo: frontmatter.repo ?? "",
    branch: frontmatter.branch ?? "",
    worktree: frontmatter.worktree ?? "",
    agent: {
      type,
      label: frontmatter.agentLabel ?? defaultAgentLabel(type),
      ...(frontmatter.agentVersion ? { version: frontmatter.agentVersion } : {})
    },
    startedAt,
    updatedAt,
    threadId: frontmatter.threadId ?? "",
    ...(pid !== undefined ? { pid } : {}),
    ...(frontmatter.transport ? { transport: parseTransport(frontmatter.transport) } : {}),
    ...(frontmatter.injectionSupported ? { injectionSupported: parseBoolean(frontmatter.injectionSupported) } : {}),
    ...(frontmatter.endedAt ? { endedAt: frontmatter.endedAt } : {}),
    ...(frontmatter.lastPrompt ? { lastPrompt: frontmatter.lastPrompt } : {}),
    ...(frontmatter.changedFiles ? { changedFiles: splitList(frontmatter.changedFiles) } : {}),
    ...(frontmatter.testResult ? { testResult: parseTestResult(frontmatter.testResult) } : {})
  };
}

export function parseAgentSessionMarkdownNotes(notes: AgentSessionMarkdownNote[], riverRoot = "River"): RiverAgentSession[] {
  return notes
    .filter((note) => isAgentSessionMarkdownPath(note.path, riverRoot))
    .map(parseAgentSessionMarkdown)
    .filter((session): session is RiverAgentSession => !!session)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function createAgentSessionMarkdown(input: CreateAgentSessionMarkdownInput): string {
  const frontmatter: Record<string, string> = {
    id: input.session.id,
    status: input.session.status,
    user: input.session.user,
    device: input.session.device,
    repo: input.session.repo,
    branch: input.session.branch,
    worktree: input.session.worktree,
    agentType: input.session.agent.type,
    agentLabel: input.session.agent.label,
    startedAt: input.session.startedAt,
    updatedAt: input.session.updatedAt,
    threadId: input.session.threadId
  };
  if (input.session.agent.version) {
    frontmatter.agentVersion = input.session.agent.version;
  }
  if (input.session.pid !== undefined) {
    frontmatter.pid = String(input.session.pid);
  }
  if (input.session.transport) {
    frontmatter.transport = input.session.transport;
  }
  if (input.session.injectionSupported !== undefined) {
    frontmatter.injectionSupported = String(input.session.injectionSupported);
  }
  if (input.session.endedAt) {
    frontmatter.endedAt = input.session.endedAt;
  }
  if (input.session.lastPrompt) {
    frontmatter.lastPrompt = input.session.lastPrompt;
  }
  if (input.session.changedFiles?.length) {
    frontmatter.changedFiles = input.session.changedFiles.join(", ");
  }
  if (input.session.testResult) {
    frontmatter.testResult = input.session.testResult;
  }

  return [
    "---",
    ...Object.entries(frontmatter).map(([key, value]) => `${key}: ${escapeFrontmatterValue(value)}`),
    "---",
    "",
    `# ${input.session.agent.label} session`,
    "",
    "## Corrections",
    "",
    ...(input.corrections ?? []).map(formatCorrection),
    ""
  ].join("\n");
}

export function createAgentCorrection(input: {
  sessionId: string;
  message: string;
  reviewer?: string;
  mode?: RiverAgentCorrectionMode;
  now?: Date;
}): RiverAgentCorrection {
  const createdAt = (input.now ?? new Date()).toISOString();
  const mode = parseCorrectionMode(input.mode ?? "inject-next-turn");
  const message = input.message.trim();
  if (!message) {
    throw new Error("Correction message is required.");
  }

  return {
    id: `correction-${createdAt.replace(/[^0-9]/g, "").slice(0, 14)}`,
    sessionId: input.sessionId,
    mode,
    reviewer: input.reviewer?.trim() || "reviewer",
    message,
    createdAt,
    status: "queued"
  };
}

function formatCorrection(correction: RiverAgentCorrection): string {
  return [
    `### ${correction.id}`,
    `- sessionId: ${correction.sessionId}`,
    `- mode: ${correction.mode}`,
    `- reviewer: ${correction.reviewer}`,
    `- status: ${correction.status}`,
    `- createdAt: ${correction.createdAt}`,
    `- message: ${correction.message}`,
    ""
  ].join("\n");
}

function extractFrontmatter(markdown: string): Record<string, string> | undefined {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown);
  if (!match) {
    return undefined;
  }

  const entries: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n|\r/)) {
    const parsed = /^\s*([A-Za-z][\w-]*)\s*:\s*(.*?)\s*$/.exec(line);
    if (parsed) {
      entries[parsed[1]] = unquoteFrontmatterValue(parsed[2]);
    }
  }

  return entries;
}

function parseAgentType(value: string): RiverAgentType {
  const normalized = value.trim().toLowerCase();
  return VALID_AGENT_TYPES.has(normalized as RiverAgentType) ? (normalized as RiverAgentType) : "generic-cli";
}

function parseSessionStatus(value: string): RiverAgentSessionStatus {
  const normalized = value.trim().toLowerCase();
  return VALID_SESSION_STATUSES.has(normalized as RiverAgentSessionStatus) ? (normalized as RiverAgentSessionStatus) : "queued";
}

function parseCorrectionMode(value: string): RiverAgentCorrectionMode {
  const normalized = value.trim().toLowerCase();
  return VALID_CORRECTION_MODES.has(normalized as RiverAgentCorrectionMode) ? (normalized as RiverAgentCorrectionMode) : "inject-next-turn";
}

function parseTestResult(value: string): RiverAgentSession["testResult"] {
  const normalized = value.trim().toLowerCase();
  if (normalized === "passed" || normalized === "failed") {
    return normalized;
  }
  return "unknown";
}

function parseTransport(value: string): RiverAgentSession["transport"] {
  const normalized = value.trim().toLowerCase();
  return normalized === "pty" ? "pty" : "stdio";
}

function parseBoolean(value: string): boolean {
  return value.trim().toLowerCase() === "true";
}

function parseOptionalNumber(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function defaultAgentLabel(type: RiverAgentType): string {
  if (type === "codex") {
    return "Codex";
  }
  if (type === "claude-code") {
    return "Claude Code";
  }
  return "Generic CLI";
}

function splitList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
}

function stripMarkdownExtension(value: string): string {
  return value.replace(/\.md$/i, "");
}

function escapeFrontmatterValue(value: string): string {
  return /[:\n\r]/.test(value) ? JSON.stringify(value) : value;
}

function unquoteFrontmatterValue(value: string): string {
  const trimmed = value.trim();
  if (!trimmed.startsWith('"')) {
    return trimmed;
  }

  try {
    return JSON.parse(trimmed) as string;
  } catch {
    return trimmed.replace(/^"|"$/g, "");
  }
}
