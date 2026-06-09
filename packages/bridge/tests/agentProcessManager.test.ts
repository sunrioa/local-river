import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AgentProcessManager } from "../src/agentProcessManager";
import { InMemoryBridgeAgentSessionRegistry } from "../src/agentSessionRegistry";

describe("AgentProcessManager", () => {
  it("launches a managed process and writes reviewer corrections to stdin", async () => {
    const directory = await mkdtemp(join(tmpdir(), "river-agent-process-"));
    const inputPath = join(directory, "stdin.txt");
    const scriptPath = join(directory, "agent.js");
    await writeFile(
      scriptPath,
      [
        "const fs = require('node:fs');",
        `const output = ${JSON.stringify(inputPath)};`,
        "process.stdin.on('data', chunk => fs.appendFileSync(output, chunk));",
        "setInterval(() => {}, 1000);"
      ].join("\n"),
      "utf8"
    );
    const registry = new InMemoryBridgeAgentSessionRegistry();
    const manager = new AgentProcessManager({ registry });

    try {
      const managed = await manager.launch({
        id: "session-test",
        agentType: "generic-cli",
        command: process.execPath,
        args: [scriptPath],
        repo: "repo",
        worktree: directory,
        threadId: "River/Threads/task.md"
      });
      const delivered = await manager.injectCorrection(managed.session.id, "Use the reviewer fix.");

      await waitForFileText(inputPath, "Use the reviewer fix.");

      expect(delivered).toBe(true);
      expect(registry.get("session-test")?.session.status).toBe("running");
    } finally {
      await manager.shutdown();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("appends agent output and corrections to the thread timeline", async () => {
    const directory = await mkdtemp(join(tmpdir(), "river-agent-process-timeline-"));
    const inputPath = join(directory, "stdin.txt");
    const threadPath = join(directory, "task.md");
    const scriptPath = join(directory, "agent.js");
    await writeFile(
      threadPath,
      [
        "---",
        "river:",
        "  type: task-thread",
        "  status: active",
        "  channel: infra-debug",
        "---",
        "",
        "# Task",
        "",
        "## Timeline",
        ""
      ].join("\n"),
      "utf8"
    );
    await writeFile(
      scriptPath,
      [
        "const fs = require('node:fs');",
        "console.log('agent started');",
        `const output = ${JSON.stringify(inputPath)};`,
        "process.stdin.on('data', chunk => fs.appendFileSync(output, chunk));",
        "setInterval(() => {}, 1000);"
      ].join("\n"),
      "utf8"
    );
    const registry = new InMemoryBridgeAgentSessionRegistry();
    const manager = new AgentProcessManager({
      registry,
      timelineStore: {
        append: async (threadId, event) => {
          const { appendTimelineEvent } = await import("../../../src/markdown/taskThreadMarkdown");
          const markdown = await readFile(threadId, "utf8");
          await writeFile(threadId, appendTimelineEvent(markdown, event), "utf8");
        }
      }
    });

    try {
      const managed = await manager.launch({
        id: "session-timeline",
        agentType: "generic-cli",
        command: process.execPath,
        args: [scriptPath],
        repo: "repo",
        worktree: directory,
        threadId: threadPath,
        transport: "stdio"
      });
      await waitForFileText(threadPath, "agent-output");
      await manager.injectCorrection(managed.session.id, "Use reviewer guidance.");
      await waitForFileText(threadPath, "agent-correction");

      const timeline = await readFile(threadPath, "utf8");
      expect(timeline).toContain("agent-output");
      expect(timeline).toContain("agent started");
      expect(timeline).toContain("agent-correction");
      expect(timeline).toContain("Use reviewer guidance.");
    } finally {
      await manager.shutdown();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("uses PTY transport when a PTY factory is available", async () => {
    const registry = new InMemoryBridgeAgentSessionRegistry();
    const writes: string[] = [];
    const manager = new AgentProcessManager({
      registry,
      ptyFactory: {
        spawn: () => {
          return {
            pid: 1234,
            write: (data: string) => writes.push(data),
            kill: () => undefined,
            onExit: () => undefined
          };
        }
      }
    });

    try {
      const managed = await manager.launch({
        id: "session-pty",
        agentType: "codex",
        command: "codex",
        repo: "repo",
        worktree: process.cwd(),
        threadId: "River/Threads/task.md",
        initialPrompt: "Start here."
      });
      const delivered = await manager.injectCorrection("session-pty", "Reviewer correction.");

      expect(managed.transport).toBe("pty");
      expect(managed.pid).toBe(1234);
      expect(managed.session.transport).toBe("pty");
      expect(managed.session.injectionSupported).toBe(true);
      expect(delivered).toBe(true);
      expect(writes.join("")).toContain("Start here.");
      expect(writes.join("")).toContain("Reviewer correction.");
      expect(writes.join("")).toContain("\r");
    } finally {
      await manager.shutdown();
    }
  });

  it("wraps Windows command shims through cmd.exe when launching through PTY", async () => {
    const directory = await mkdtemp(join(tmpdir(), "river-agent-pty-shim-"));
    const commandName = `river-agent-shim-${process.pid}`;
    const shimPath = join(directory, `${commandName}.cmd`);
    const previousPath = process.env.PATH;
    const captured: Array<{ command: string; args: string[] }> = [];
    await writeFile(shimPath, "@echo off\r\n", "utf8");
    process.env.PATH = `${directory};${previousPath ?? ""}`;
    const registry = new InMemoryBridgeAgentSessionRegistry();
    const manager = new AgentProcessManager({
      registry,
      ptyFactory: {
        spawn: (command, args) => {
          captured.push({ command, args });
          return {
            pid: 1234,
            write: () => undefined,
            kill: () => undefined,
            onExit: () => undefined
          };
        }
      }
    });

    try {
      const managed = await manager.launch({
        id: "session-windows-shim",
        agentType: "codex",
        command: commandName,
        args: ["--profile", "River Test"],
        repo: "repo",
        worktree: directory,
        threadId: "River/Threads/task.md",
        transport: "pty"
      });

      expect(managed.transport).toBe("pty");
      if (process.platform === "win32") {
        expect(captured[0]?.command.toLowerCase()).toContain("cmd");
        expect(captured[0]?.args).toEqual([
          "/d",
          "/s",
          "/c",
          `"${shimPath}" "--profile" "River Test"`
        ]);
      } else {
        expect(captured[0]).toEqual({ command: commandName, args: ["--profile", "River Test"] });
      }
    } finally {
      await manager.shutdown();
      process.env.PATH = previousPath;
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("prefers PowerShell shims for Windows PTY launches when they are available", async () => {
    const directory = await mkdtemp(join(tmpdir(), "river-agent-pty-ps1-"));
    const commandName = `river-agent-ps1-${process.pid}`;
    const cmdPath = join(directory, `${commandName}.cmd`);
    const ps1Path = join(directory, `${commandName}.ps1`);
    const previousPath = process.env.PATH;
    const captured: Array<{ command: string; args: string[] }> = [];
    await writeFile(cmdPath, "@echo off\r\n", "utf8");
    await writeFile(ps1Path, "Write-Host river\r\n", "utf8");
    process.env.PATH = `${directory};${previousPath ?? ""}`;
    const registry = new InMemoryBridgeAgentSessionRegistry();
    const manager = new AgentProcessManager({
      registry,
      ptyFactory: {
        spawn: (command, args) => {
          captured.push({ command, args });
          return {
            pid: 1234,
            write: () => undefined,
            kill: () => undefined,
            onExit: () => undefined
          };
        }
      }
    });

    try {
      const managed = await manager.launch({
        id: "session-windows-ps1",
        agentType: "codex",
        command: commandName,
        args: ["--profile", "River Test"],
        repo: "repo",
        worktree: directory,
        threadId: "River/Threads/task.md",
        transport: "pty"
      });

      expect(managed.transport).toBe("pty");
      if (process.platform === "win32") {
        expect(captured[0]?.command.toLowerCase()).toContain("powershell");
        expect(captured[0]?.command.toLowerCase()).toMatch(/\.exe$/);
        expect(captured[0]?.args).toEqual([
          "-NoLogo",
          "-NoProfile",
          "-ExecutionPolicy",
          "Bypass",
          "-File",
          ps1Path,
          "--profile",
          "River Test"
        ]);
      } else {
        expect(captured[0]).toEqual({ command: commandName, args: ["--profile", "River Test"] });
      }
    } finally {
      await manager.shutdown();
      process.env.PATH = previousPath;
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("falls back to stdio when PTY loading fails in auto mode", async () => {
    const directory = await mkdtemp(join(tmpdir(), "river-agent-process-fallback-"));
    const inputPath = join(directory, "stdin.txt");
    const scriptPath = join(directory, "agent.js");
    await writeFile(
      scriptPath,
      [
        "const fs = require('node:fs');",
        `const output = ${JSON.stringify(inputPath)};`,
        "process.stdin.on('data', chunk => fs.appendFileSync(output, chunk));",
        "setInterval(() => {}, 1000);"
      ].join("\n"),
      "utf8"
    );
    const registry = new InMemoryBridgeAgentSessionRegistry();
    const manager = new AgentProcessManager({
      registry,
      loadPtyFactory: async () => undefined
    });

    try {
      const managed = await manager.launch({
        id: "session-stdio",
        agentType: "generic-cli",
        command: process.execPath,
        args: [scriptPath],
        repo: "repo",
        worktree: directory,
        threadId: "River/Threads/task.md",
        transport: "auto"
      });
      await manager.injectCorrection("session-stdio", "Fallback correction.");
      await waitForFileText(inputPath, "Fallback correction.");

      expect(managed.transport).toBe("stdio");
      expect(registry.get("session-stdio")?.session.transport).toBe("stdio");
    } finally {
      await manager.shutdown();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("requires PTY by default for interactive Codex and Claude Code sessions", async () => {
    const registry = new InMemoryBridgeAgentSessionRegistry();
    const manager = new AgentProcessManager({
      registry,
      loadPtyFactory: async () => undefined
    });

    await expect(
      manager.launch({
        id: "session-codex-no-pty",
        agentType: "codex",
        command: process.execPath,
        repo: "repo",
        worktree: process.cwd(),
        threadId: "River/Threads/task.md"
      })
    ).rejects.toThrow("PTY transport was requested");

    expect(registry.get("session-codex-no-pty")?.session.status).toBe("failed");
  });
});

async function waitForFileText(path: string, text: string): Promise<void> {
  const startedAt = Date.now();
  while (Date.now() - startedAt < 5000) {
    try {
      const content = await readFile(path, "utf8");
      if (content.includes(text)) {
        return;
      }
    } catch {
      // file not written yet
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Timed out waiting for ${text}`);
}
