export type RiverAgentType = "codex" | "claude-code" | "generic-cli";
export type RiverAgentSessionStatus = "queued" | "running" | "waiting-review" | "paused" | "completed" | "failed" | "cancelled";

export interface RiverAgentDescriptor {
  type: RiverAgentType;
  label: string;
  version?: string;
}

export interface RiverAgentSession {
  id: string;
  status: RiverAgentSessionStatus;
  user: string;
  device: string;
  repo: string;
  branch: string;
  worktree: string;
  agent: RiverAgentDescriptor;
  startedAt: string;
  updatedAt: string;
  threadId: string;
  endedAt?: string;
  lastPrompt?: string;
  changedFiles?: string[];
  testResult?: "unknown" | "passed" | "failed";
}
