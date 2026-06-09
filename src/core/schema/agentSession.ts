export type RiverAgentType = "codex" | "claude-code" | "generic-cli";
export type RiverAgentTransport = "pty" | "stdio";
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
  pid?: number;
  transport?: RiverAgentTransport;
  injectionSupported?: boolean;
  endedAt?: string;
  lastPrompt?: string;
  changedFiles?: string[];
  testResult?: "unknown" | "passed" | "failed";
}

export type RiverAgentCorrectionMode = "comment" | "inject-next-turn" | "pause-for-review" | "stop";

export interface RiverAgentCorrection {
  id: string;
  sessionId: string;
  mode: RiverAgentCorrectionMode;
  reviewer: string;
  message: string;
  createdAt: string;
  status: "queued" | "delivered" | "acknowledged" | "failed";
}
