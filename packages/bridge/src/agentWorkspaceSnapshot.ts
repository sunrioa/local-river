import { execFile } from "node:child_process";
import { access } from "node:fs/promises";
import { promisify } from "node:util";
import type { RiverAgentSession } from "../../../src/core/schema/agentSession";

const execFileAsync = promisify(execFile);

export interface BridgeAgentWorkspaceSnapshot {
  changedFiles: string[];
  gitDiff: string;
  testResult: RiverAgentSession["testResult"];
  testSummary: string;
  collectedAt: string;
}

export async function collectAgentWorkspaceSnapshot(session: RiverAgentSession): Promise<BridgeAgentWorkspaceSnapshot> {
  const collectedAt = new Date().toISOString();
  if (!session.worktree) {
    return emptySnapshot(collectedAt, "No worktree configured.");
  }

  try {
    await access(session.worktree);
  } catch {
    return emptySnapshot(collectedAt, `Worktree is not accessible: ${session.worktree}`);
  }

  const [changedFiles, gitDiff, testSummary] = await Promise.all([
    readChangedFiles(session.worktree),
    readGitDiff(session.worktree),
    readTestSummary(session.worktree)
  ]);

  return {
    changedFiles,
    gitDiff,
    testResult: parseTestResult(testSummary),
    testSummary,
    collectedAt
  };
}

async function readChangedFiles(worktree: string): Promise<string[]> {
  const output = await runGit(worktree, ["status", "--short"]);
  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^..?\s+/, "").trim())
    .slice(0, 100);
}

async function readGitDiff(worktree: string): Promise<string> {
  const output = await runGit(worktree, ["diff", "--stat", "--", "."]);
  if (output.trim()) {
    return output.trim();
  }

  const staged = await runGit(worktree, ["diff", "--cached", "--stat", "--", "."]);
  return staged.trim();
}

async function readTestSummary(worktree: string): Promise<string> {
  const output = await runGit(worktree, ["log", "-1", "--pretty=%s"]);
  return output.trim() ? `Last commit: ${output.trim()}` : "No test result reported yet.";
}

async function runGit(worktree: string, args: string[]): Promise<string> {
  try {
    const result = await execFileAsync("git", args, {
      cwd: worktree,
      timeout: 5000,
      windowsHide: true,
      maxBuffer: 512_000
    });
    return result.stdout;
  } catch {
    return "";
  }
}

function parseTestResult(summary: string): RiverAgentSession["testResult"] {
  const normalized = summary.toLowerCase();
  if (/\b(pass|passed|success|green)\b/.test(normalized)) {
    return "passed";
  }
  if (/\b(fail|failed|error|red)\b/.test(normalized)) {
    return "failed";
  }
  return "unknown";
}

function emptySnapshot(collectedAt: string, reason: string): BridgeAgentWorkspaceSnapshot {
  return {
    changedFiles: [],
    gitDiff: "",
    testResult: "unknown",
    testSummary: reason,
    collectedAt
  };
}
