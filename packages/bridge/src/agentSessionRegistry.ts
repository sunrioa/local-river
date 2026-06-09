import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { createAgentCorrection, createAgentSessionMarkdown, parseAgentSessionMarkdown } from "../../../src/core/agentSessions";
import type { RiverAgentCorrection, RiverAgentCorrectionMode, RiverAgentSession } from "../../../src/core/schema/agentSession";

export interface RegisterBridgeAgentSessionInput {
  id?: string;
  status?: RiverAgentSession["status"];
  user?: string;
  device?: string;
  repo: string;
  branch?: string;
  worktree?: string;
  agentType?: RiverAgentSession["agent"]["type"];
  agentLabel?: string;
  agentVersion?: string;
  threadId: string;
  pid?: number;
  transport?: RiverAgentSession["transport"];
  injectionSupported?: boolean;
  startedAt?: string;
  updatedAt?: string;
  lastPrompt?: string;
  changedFiles?: string[];
  testResult?: RiverAgentSession["testResult"];
}

export interface BridgeAgentSessionRecord {
  session: RiverAgentSession;
  corrections: RiverAgentCorrection[];
}

export interface SubmitBridgeAgentCorrectionInput {
  sessionId: string;
  message: string;
  reviewer?: string;
  mode?: RiverAgentCorrectionMode;
}

export interface BridgeAgentSessionRegistry {
  list(): RiverAgentSession[];
  get(sessionId: string): BridgeAgentSessionRecord | undefined;
  register(input: RegisterBridgeAgentSessionInput): Promise<RiverAgentSession>;
  submitCorrection(input: SubmitBridgeAgentCorrectionInput): Promise<RiverAgentCorrection>;
  updateCorrectionStatus(sessionId: string, correctionId: string, status: RiverAgentCorrection["status"]): Promise<RiverAgentCorrection | undefined>;
}

export class InMemoryBridgeAgentSessionRegistry implements BridgeAgentSessionRegistry {
  private readonly records = new Map<string, BridgeAgentSessionRecord>();

  constructor(seedSessions: RiverAgentSession[] = []) {
    for (const session of seedSessions) {
      this.records.set(session.id, { session, corrections: [] });
    }
  }

  list(): RiverAgentSession[] {
    return [...this.records.values()].map((record) => record.session).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  get(sessionId: string): BridgeAgentSessionRecord | undefined {
    return this.records.get(sessionId);
  }

  async register(input: RegisterBridgeAgentSessionInput): Promise<RiverAgentSession> {
    return this.registerSync(input);
  }

  registerSync(input: RegisterBridgeAgentSessionInput): RiverAgentSession {
    const now = new Date().toISOString();
    const id = input.id?.trim() || `session-${now.replace(/[^0-9]/g, "").slice(0, 14)}`;
    const previous = this.records.get(id);
    const session: RiverAgentSession = {
      id,
      status: input.status ?? previous?.session.status ?? "running",
      user: input.user?.trim() || previous?.session.user || "local-user",
      device: input.device?.trim() || previous?.session.device || "local-device",
      repo: input.repo.trim(),
      branch: input.branch?.trim() || previous?.session.branch || "",
      worktree: input.worktree?.trim() || previous?.session.worktree || "",
      agent: {
        type: input.agentType ?? previous?.session.agent.type ?? "generic-cli",
        label: input.agentLabel?.trim() || previous?.session.agent.label || defaultAgentLabel(input.agentType ?? previous?.session.agent.type ?? "generic-cli"),
        ...(input.agentVersion ? { version: input.agentVersion } : previous?.session.agent.version ? { version: previous.session.agent.version } : {})
      },
      startedAt: input.startedAt ?? previous?.session.startedAt ?? now,
      updatedAt: input.updatedAt ?? now,
      threadId: input.threadId,
      ...(input.pid !== undefined ? { pid: input.pid } : previous?.session.pid !== undefined ? { pid: previous.session.pid } : {}),
      ...(input.transport ? { transport: input.transport } : previous?.session.transport ? { transport: previous.session.transport } : {}),
      ...(input.injectionSupported !== undefined
        ? { injectionSupported: input.injectionSupported }
        : previous?.session.injectionSupported !== undefined
          ? { injectionSupported: previous.session.injectionSupported }
          : {}),
      ...(input.lastPrompt ? { lastPrompt: input.lastPrompt } : previous?.session.lastPrompt ? { lastPrompt: previous.session.lastPrompt } : {}),
      ...(input.changedFiles ? { changedFiles: input.changedFiles } : previous?.session.changedFiles ? { changedFiles: previous.session.changedFiles } : {}),
      ...(input.testResult ? { testResult: input.testResult } : previous?.session.testResult ? { testResult: previous.session.testResult } : {})
    };

    this.records.set(id, { session, corrections: previous?.corrections ?? [] });
    return session;
  }

  async submitCorrection(input: SubmitBridgeAgentCorrectionInput): Promise<RiverAgentCorrection> {
    return this.submitCorrectionSync(input);
  }

  submitCorrectionSync(input: SubmitBridgeAgentCorrectionInput): RiverAgentCorrection {
    const record = this.records.get(input.sessionId);
    if (!record) {
      throw new Error(`Agent session not found: ${input.sessionId}`);
    }

    const correction = createAgentCorrection(input);
    record.corrections.push(correction);
    record.session = {
      ...record.session,
      status: correction.mode === "pause-for-review" ? "paused" : record.session.status === "completed" ? "waiting-review" : record.session.status,
      updatedAt: correction.createdAt
    };
    return correction;
  }

  async updateCorrectionStatus(
    sessionId: string,
    correctionId: string,
    status: RiverAgentCorrection["status"]
  ): Promise<RiverAgentCorrection | undefined> {
    return this.updateCorrectionStatusSync(sessionId, correctionId, status);
  }

  updateCorrectionStatusSync(
    sessionId: string,
    correctionId: string,
    status: RiverAgentCorrection["status"]
  ): RiverAgentCorrection | undefined {
    const record = this.records.get(sessionId);
    const correction = record?.corrections.find((candidate) => candidate.id === correctionId);
    if (!record || !correction) {
      return undefined;
    }

    correction.status = status;
    record.session = {
      ...record.session,
      updatedAt: new Date().toISOString()
    };
    return correction;
  }
}

export interface MarkdownBridgeAgentSessionRegistryOptions {
  vaultPath: string;
  riverRoot?: string;
}

export class MarkdownBridgeAgentSessionRegistry implements BridgeAgentSessionRegistry {
  private readonly memory = new InMemoryBridgeAgentSessionRegistry();
  private readonly vaultPath: string;
  private readonly riverRoot: string;

  constructor(options: MarkdownBridgeAgentSessionRegistryOptions) {
    this.vaultPath = options.vaultPath;
    this.riverRoot = options.riverRoot ?? "River";
  }

  list(): RiverAgentSession[] {
    return this.memory.list();
  }

  get(sessionId: string): BridgeAgentSessionRecord | undefined {
    return this.memory.get(sessionId);
  }

  async register(input: RegisterBridgeAgentSessionInput): Promise<RiverAgentSession> {
    const session = this.memory.registerSync(input);
    await this.persist(session.id);
    return session;
  }

  async submitCorrection(input: SubmitBridgeAgentCorrectionInput): Promise<RiverAgentCorrection> {
    const correction = this.memory.submitCorrectionSync(input);
    await this.persist(input.sessionId);
    return correction;
  }

  async updateCorrectionStatus(
    sessionId: string,
    correctionId: string,
    status: RiverAgentCorrection["status"]
  ): Promise<RiverAgentCorrection | undefined> {
    const correction = this.memory.updateCorrectionStatusSync(sessionId, correctionId, status);
    await this.persist(sessionId);
    return correction;
  }

  async hydrate(): Promise<void> {
    let entries: string[];
    try {
      entries = await readdir(this.sessionDirectory());
    } catch (error) {
      if (isMissingFile(error)) {
        return;
      }
      throw error;
    }

    for (const entry of entries) {
      if (!entry.toLowerCase().endsWith(".md")) {
        continue;
      }

      const content = await readFile(join(this.sessionDirectory(), entry), "utf8");
      const session = parseAgentSessionMarkdown({
        path: `${this.riverRoot}/AgentSessions/${entry}`,
        content
      });
      if (!session) {
        continue;
      }

      this.memory.registerSync({
        id: session.id,
        status: session.status,
        user: session.user,
        device: session.device,
        repo: session.repo,
        branch: session.branch,
        worktree: session.worktree,
        agentType: session.agent.type,
        agentLabel: session.agent.label,
        agentVersion: session.agent.version,
        threadId: session.threadId,
        pid: session.pid,
        transport: session.transport,
        injectionSupported: session.injectionSupported,
        startedAt: session.startedAt,
        updatedAt: session.updatedAt,
        lastPrompt: session.lastPrompt,
        changedFiles: session.changedFiles,
        testResult: session.testResult
      });
    }
  }

  async persist(sessionId: string): Promise<void> {
    const record = this.memory.get(sessionId);
    if (!record) {
      return;
    }

    const filePath = join(this.sessionDirectory(), `${sanitizeSessionId(sessionId)}.md`);
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, createAgentSessionMarkdown(record), "utf8");
  }

  private sessionDirectory(): string {
    return join(this.vaultPath, ...`${this.riverRoot}/AgentSessions`.split("/").filter(Boolean));
  }
}

function defaultAgentLabel(type: RiverAgentSession["agent"]["type"]): string {
  if (type === "codex") {
    return "Codex";
  }
  if (type === "claude-code") {
    return "Claude Code";
  }
  return "Generic CLI";
}

function sanitizeSessionId(sessionId: string): string {
  return sessionId.replace(/[\\/:*?"<>|]/g, "-");
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === "ENOENT";
}
