import { AddressInfo } from "node:net";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough, Writable } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import { AgentProcessManager } from "../src/agentProcessManager";
import { runAgentShim, parseAgentShimArgs } from "../src/agentShim";
import { InMemoryBridgeAgentSessionRegistry } from "../src/agentSessionRegistry";
import { startBridgeServer } from "../src/server";
import type { BridgeConfig } from "../src/config";

const servers: Array<{ close: (callback: () => void) => void }> = [];

afterEach(async () => {
  await Promise.all(servers.map((server) => new Promise<void>((resolve) => server.close(resolve))));
  servers.length = 0;
});

describe("agent shim", () => {
  it("parses wrapper args without requiring bridge-managed launch", () => {
    const options = parseAgentShimArgs(
      [
        "--bridge",
        "http://127.0.0.1:8787/",
        "--agent",
        "claude",
        "--thread",
        "River/Threads/task.md",
        "--worktree",
        "C:\\repo",
        "--repo",
        "repo",
        "--transport",
        "stdio",
        "--",
        "node",
        "agent.js"
      ],
      { USERNAME: "elaina" },
      "C:\\repo"
    );

    expect(options).toMatchObject({
      bridgeUrl: "http://127.0.0.1:8787",
      agentType: "claude-code",
      threadId: "River/Threads/task.md",
      worktree: "C:\\repo",
      repo: "repo",
      transport: "stdio",
      command: "node",
      args: ["agent.js"],
      user: "elaina"
    });
  });

  it("registers a local process, mirrors output to the bridge, and injects queued corrections", async () => {
    const directory = await mkdtemp(join(tmpdir(), "river-agent-shim-"));
    const inputPath = join(directory, "stdin.txt");
    const scriptPath = join(directory, "shim-agent.js");
    await writeFile(
      scriptPath,
      [
        "const fs = require('node:fs');",
        "console.log('shim agent booted');",
        `const output = ${JSON.stringify(inputPath)};`,
        "process.stdin.on('data', chunk => {",
        "  fs.appendFileSync(output, chunk);",
        "  console.log('shim received correction');",
        "  process.exit(0);",
        "});",
        "setTimeout(() => process.exit(2), 5000);"
      ].join("\n"),
      "utf8"
    );
    const registry = new InMemoryBridgeAgentSessionRegistry();
    const agentProcessManager = new AgentProcessManager({ registry, loadPtyFactory: async () => undefined });
    const server = await startBridgeServer(testConfig(), {
      agentSessionRegistry: registry,
      agentProcessManager
    });
    servers.push(server);
    const input = new PassThrough();

    try {
      const output = new Writable({ write: (_chunk, _encoding, callback) => callback() });
      const runPromise = runAgentShim({
        bridgeUrl: serverUrl(server),
        agentType: "generic-cli",
        command: process.execPath,
        args: [scriptPath],
        repo: "repo",
        worktree: directory,
        threadId: "River/Threads/task.md",
        transport: "stdio",
        pollIntervalMs: 50,
        input,
        output,
        errorOutput: output
      });

      await waitFor(() => registry.list().length > 0);
      const sessionId = registry.list()[0]?.id;
      if (!sessionId) {
        throw new Error("Expected shim session id");
      }
      await waitFor(() => agentProcessManager.getCapturedOutput(sessionId).some((event) => event.text.includes("shim agent booted")));

      await fetch(`${serverUrl(server)}/v1/agent-sessions/${encodeURIComponent(sessionId)}/corrections`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "http://127.0.0.1:5174" },
        body: JSON.stringify({ message: "Use the shim correction.", reviewer: "lead" })
      });

      await waitForFileText(inputPath, "Use the shim correction.");
      const result = await runPromise;
      const record = registry.get(sessionId);

      expect(result.sessionId).toBe(sessionId);
      expect(result.exitCode).toBe(0);
      expect(record?.corrections[0]).toMatchObject({ status: "delivered" });
      expect(record?.session.status).toBe("completed");
    } finally {
      input.destroy();
      await agentProcessManager.shutdown();
      await rm(directory, { recursive: true, force: true });
    }
  }, 10000);
});

function testConfig(): BridgeConfig {
  return {
    host: "127.0.0.1",
    port: 0,
    allowedOrigins: ["http://127.0.0.1:5174"],
    defaultProviderId: "openai",
    riverRoot: "River",
    providers: [
      {
        id: "openai",
        type: "openai-compatible",
        name: "OpenAI",
        apiKey: "test-key",
        defaultModel: "gpt-4.1"
      }
    ]
  };
}

function serverUrl(server: { address: () => AddressInfo | string | null }): string {
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Expected TCP server address");
  }

  return `http://127.0.0.1:${address.port}`;
}

async function waitForFileText(path: string, text: string): Promise<void> {
  await waitFor(async () => {
    try {
      return (await readFile(path, "utf8")).includes(text);
    } catch {
      return false;
    }
  });
}

async function waitFor(predicate: () => Promise<boolean> | boolean): Promise<void> {
  const startedAt = Date.now();
  while (Date.now() - startedAt < 5000) {
    if (await predicate()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error("Timed out waiting for condition");
}
