import { AddressInfo } from "node:net";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AgentProcessManager } from "../src/agentProcessManager";
import { InMemoryBridgeAgentSessionRegistry } from "../src/agentSessionRegistry";
import { startBridgeServer } from "../src/server";
import type { BridgeConfig } from "../src/config";
import type { ModelProvider, ProviderRequest } from "../../../src/providers/types";

const servers: Array<{ close: (callback: () => void) => void }> = [];

afterEach(async () => {
  await Promise.all(servers.map((server) => new Promise<void>((resolve) => server.close(resolve))));
  servers.length = 0;
});

describe("Local River bridge server", () => {
  it("serves health on localhost", async () => {
    const registry = new InMemoryBridgeAgentSessionRegistry();
    const agentProcessManager = new AgentProcessManager({ registry });
    const server = await startBridgeServer(testConfig(), {
      providerFactory: fakeProviderFactory("unused"),
      agentSessionRegistry: registry,
      agentProcessManager
    });
    servers.push(server);

    const response = await fetch(`${serverUrl(server)}/health`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, name: "local-river-bridge" });
  });

  it("serves public bridge status without leaking provider API keys", async () => {
    const registry = new InMemoryBridgeAgentSessionRegistry();
    const agentProcessManager = new AgentProcessManager({ registry });
    const server = await startBridgeServer(testConfig(), {
      providerFactory: fakeProviderFactory("unused"),
      agentSessionRegistry: registry,
      agentProcessManager
    });
    servers.push(server);

    const response = await fetch(`${serverUrl(server)}/v1/bridge/status`, {
      headers: { Origin: "http://127.0.0.1:5174" }
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("http://127.0.0.1:5174");
    expect(await response.json()).toEqual({
      ok: true,
      defaultProviderId: "openai",
      channels: [
        expect.objectContaining({
          id: "default",
          visibility: "public-internal"
        })
      ],
      agentSessions: [],
      providers: [
        {
          id: "openai",
          type: "openai-compatible",
          name: "OpenAI",
          defaultModel: "gpt-4.1"
        }
      ]
    });
  });

  it("requires bearer auth for v1 routes when a bridge token is configured", async () => {
    const server = await startBridgeServer({ ...testConfig(), authToken: "secret" }, { providerFactory: fakeProviderFactory("unused") });
    servers.push(server);

    const rejected = await fetch(`${serverUrl(server)}/v1/bridge/status`, {
      headers: { Origin: "http://127.0.0.1:5174" }
    });
    const accepted = await fetch(`${serverUrl(server)}/v1/bridge/status`, {
      headers: { Origin: "http://127.0.0.1:5174", Authorization: "Bearer secret" }
    });

    expect(rejected.status).toBe(401);
    expect(accepted.status).toBe(200);
  });

  it("calls the configured provider for Ask River requests", async () => {
    const providerFactory = vi.fn(() => fakeProvider("Bridge answer"));
    const server = await startBridgeServer(testConfig(), { providerFactory });
    servers.push(server);

    const response = await fetch(`${serverUrl(server)}/v1/river/ask`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://127.0.0.1:5174"
      },
      body: JSON.stringify({
        providerId: "openai",
        messages: [{ role: "user", content: "Hello" }]
      })
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("http://127.0.0.1:5174");
    expect(await response.json()).toEqual({
      text: "Bridge answer",
      providerId: "openai",
      model: "gpt-4.1",
      sources: []
    });
    expect(providerFactory).toHaveBeenCalledWith(testConfig().providers[0]);
  });

  it("builds River context messages from task Markdown, prompt, and sources", async () => {
    let capturedRequest: ProviderRequest | undefined;
    const provider = fakeProvider("Context answer");
    provider.complete = vi.fn(async (request) => {
      capturedRequest = request;
      return { text: "Context answer" };
    });
    const server = await startBridgeServer(testConfig(), { providerFactory: vi.fn(() => provider) });
    servers.push(server);

    const response = await fetch(`${serverUrl(server)}/v1/river/ask`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://127.0.0.1:5174"
      },
      body: JSON.stringify({
        providerId: "openai",
        threadMarkdown: "# Provider routing\n\n## Actions\n- [ ] Wire bridge context",
        prompt: "What should River do next?",
        sources: [{ path: "River/Decisions.md", title: "Decisions", score: 9, excerpt: "Keep Markdown-first." }],
        approvedPatterns: [
          {
            id: "prefer-pty",
            title: "Prefer PTY",
            sourceThread: "River/Threads/task.md",
            evidence: "Interactive agents require PTY.",
            approvedBy: "lead",
            approvedAt: "2026-06-08T08:00:00.000Z",
            path: "River/Patterns/approved/prefer-pty.md"
          }
        ]
      })
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      text: "Context answer",
      providerId: "openai",
      model: "gpt-4.1",
      sources: [{ path: "River/Decisions.md", title: "Decisions", score: 9, excerpt: "Keep Markdown-first." }]
    });
    expect(capturedRequest?.model).toBe("gpt-4.1");
    expect(capturedRequest?.sources).toEqual([{ path: "River/Decisions.md", title: "Decisions", score: 9, excerpt: "Keep Markdown-first." }]);
    expect(capturedRequest?.messages[0]?.role).toBe("system");
    expect(capturedRequest?.messages[1]?.content).toContain("<task_thread>");
    expect(capturedRequest?.messages[1]?.content).toContain("# Provider routing");
    expect(capturedRequest?.messages[1]?.content).toContain("<retrieved_sources>");
    expect(capturedRequest?.messages[1]?.content).toContain("<approved_patterns>");
    expect(capturedRequest?.messages[1]?.content).toContain("Interactive agents require PTY.");
    expect(capturedRequest?.messages[1]?.content).toContain("<path>River/Decisions.md</path>");
    expect(capturedRequest?.messages[1]?.content).toContain("<user_request>\nWhat should River do next?\n</user_request>");
  });

  it("manages provider profiles without leaking API keys", async () => {
    const providerFactory = vi.fn(() => fakeProvider("Anthropic answer"));
    const server = await startBridgeServer(testConfig(), { providerFactory });
    servers.push(server);

    const listResponse = await fetch(`${serverUrl(server)}/v1/providers`, {
      headers: { Origin: "http://127.0.0.1:5174" }
    });
    const saveResponse = await fetch(`${serverUrl(server)}/v1/providers`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://127.0.0.1:5174" },
      body: JSON.stringify({
        defaultProviderId: "anthropic",
        providers: [
          {
            id: "anthropic",
            type: "anthropic",
            name: "Anthropic",
            apiKey: "anthropic-secret-key",
            defaultModel: "claude-sonnet-4"
          }
        ]
      })
    });
    const askResponse = await fetch(`${serverUrl(server)}/v1/river/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://127.0.0.1:5174" },
      body: JSON.stringify({
        providerId: "anthropic",
        messages: [{ role: "user", content: "Hello" }]
      })
    });

    expect(listResponse.status).toBe(200);
    expect(await listResponse.text()).not.toContain("test-key");
    expect(saveResponse.status).toBe(200);
    expect(await saveResponse.json()).toMatchObject({
      ok: true,
      defaultProviderId: "anthropic",
      persisted: false,
      providers: [
        {
          id: "anthropic",
          hasApiKey: true,
          apiKeyPreview: "anth...-key"
        }
      ]
    });
    expect(await askResponse.json()).toEqual({
      text: "Anthropic answer",
      providerId: "anthropic",
      model: "claude-sonnet-4",
      sources: []
    });
    expect(providerFactory).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "anthropic",
        apiKey: "anthropic-secret-key"
      })
    );
  });

  it("tests provider profiles through the configured provider factory", async () => {
    const provider = fakeProvider("River provider test ok");
    provider.complete = vi.fn(async () => ({ text: "River provider test ok" }));
    const providerFactory = vi.fn(() => provider);
    const server = await startBridgeServer(testConfig(), { providerFactory });
    servers.push(server);

    const response = await fetch(`${serverUrl(server)}/v1/providers/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://127.0.0.1:5174" },
      body: JSON.stringify({
        profile: {
          id: "openai",
          type: "openai-compatible",
          name: "OpenAI",
          apiKey: "test-key",
          defaultModel: "gpt-4.1"
        }
      })
    });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json).toMatchObject({
      ok: true,
      providerId: "openai",
      model: "gpt-4.1",
      sample: "River provider test ok"
    });
    expect(provider.complete).toHaveBeenCalledWith({
      model: "gpt-4.1",
      messages: [{ role: "user", content: "Reply with exactly: River provider test ok" }],
      sources: []
    });
  });

  it("blocks agent launch in sensitive channels configured in the Vault", async () => {
    const vaultPath = await mkdtemp(join(tmpdir(), "river-bridge-sensitive-channel-"));
    const threadPath = join(vaultPath, "River", "Threads", "sensitive.md");
    await mkdir(join(vaultPath, "River", "Channels"), { recursive: true });
    await mkdir(join(vaultPath, "River", "Threads"), { recursive: true });
    await writeFile(
      join(vaultPath, "River", "Channels", "security.md"),
      ["---", "type: river-channel", "id: security", "name: Security", "visibility: sensitive", "---", "", "# Security"].join("\n"),
      "utf8"
    );
    await writeFile(threadPath, ["---", "river:", "  channel: security", "---", "", "# Sensitive"].join("\n"), "utf8");
    const server = await startBridgeServer({ ...testConfig(), vaultPath }, { providerFactory: fakeProviderFactory("unused") });
    servers.push(server);

    try {
      const response = await fetch(`${serverUrl(server)}/v1/agent-sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "http://127.0.0.1:5174" },
        body: JSON.stringify({
          id: "blocked-session",
          repo: "repo",
          threadId: "River/Threads/sensitive.md",
          agentType: "codex",
          agentLabel: "Codex"
        })
      });

      expect(response.status).toBe(403);
      expect(await response.text()).toContain("sensitive");
    } finally {
      await rm(vaultPath, { recursive: true, force: true });
    }
  });

  it("registers agent sessions and queues reviewer corrections", async () => {
    const server = await startBridgeServer(testConfig(), { providerFactory: fakeProviderFactory("unused") });
    servers.push(server);

    const registerResponse = await fetch(`${serverUrl(server)}/v1/agent-sessions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://127.0.0.1:5174"
      },
      body: JSON.stringify({
        id: "session-codex",
        repo: "obsidian-local-river",
        branch: "codex/obsidian-local-river",
        threadId: "River/Threads/task.md",
        agentType: "codex",
        agentLabel: "Codex"
      })
    });
    const correctionResponse = await fetch(`${serverUrl(server)}/v1/agent-sessions/session-codex/corrections`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://127.0.0.1:5174"
      },
      body: JSON.stringify({
        message: "Pause before editing provider config.",
        reviewer: "lead",
        mode: "pause-for-review"
      })
    });
    const listResponse = await fetch(`${serverUrl(server)}/v1/agent-sessions`, {
      headers: { Origin: "http://127.0.0.1:5174" }
    });

    expect(registerResponse.status).toBe(200);
    expect(correctionResponse.status).toBe(200);
    expect((await correctionResponse.json()).correction).toMatchObject({
      sessionId: "session-codex",
      reviewer: "lead",
      mode: "pause-for-review",
      status: "queued"
    });
    expect((await listResponse.json()).sessions[0]).toMatchObject({
      id: "session-codex",
      status: "paused",
      repo: "obsidian-local-river",
      agent: { type: "codex", label: "Codex" }
    });
  });

  it("accepts external shim output, status updates, and correction delivery acknowledgements", async () => {
    const registry = new InMemoryBridgeAgentSessionRegistry();
    const agentProcessManager = new AgentProcessManager({ registry });
    const server = await startBridgeServer(testConfig(), {
      providerFactory: fakeProviderFactory("unused"),
      agentSessionRegistry: registry,
      agentProcessManager
    });
    servers.push(server);

    await fetch(`${serverUrl(server)}/v1/agent-sessions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://127.0.0.1:5174"
      },
      body: JSON.stringify({
        id: "session-external",
        status: "running",
        repo: "obsidian-local-river",
        worktree: process.cwd(),
        threadId: "River/Threads/task.md",
        agentType: "codex",
        agentLabel: "Codex",
        transport: "pty",
        injectionSupported: true
      })
    });

    const outputResponse = await fetch(`${serverUrl(server)}/v1/agent-sessions/session-external/output`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://127.0.0.1:5174"
      },
      body: JSON.stringify({
        stream: "terminal",
        text: "external shim booted"
      })
    });
    const correctionResponse = await fetch(`${serverUrl(server)}/v1/agent-sessions/session-external/corrections`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://127.0.0.1:5174"
      },
      body: JSON.stringify({
        message: "Apply reviewer fix.",
        reviewer: "lead"
      })
    });
    const queuedResponse = await fetch(`${serverUrl(server)}/v1/agent-sessions/session-external/corrections?status=queued`, {
      headers: { Origin: "http://127.0.0.1:5174" }
    });
    const queued = await queuedResponse.json();
    const statusResponse = await fetch(`${serverUrl(server)}/v1/agent-sessions/session-external/corrections/${queued.corrections[0].id}/status`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://127.0.0.1:5174"
      },
      body: JSON.stringify({ status: "delivered" })
    });
    const completedResponse = await fetch(`${serverUrl(server)}/v1/agent-sessions/session-external/status`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://127.0.0.1:5174"
      },
      body: JSON.stringify({
        status: "completed",
        pid: 4321,
        transport: "pty",
        injectionSupported: false
      })
    });
    const snapshotResponse = await fetch(`${serverUrl(server)}/v1/agent-sessions/session-external/snapshot`, {
      headers: { Origin: "http://127.0.0.1:5174" }
    });
    const snapshotJson = await snapshotResponse.json();

    expect(outputResponse.status).toBe(200);
    expect(correctionResponse.status).toBe(200);
    expect(await correctionResponse.json()).toMatchObject({
      ok: true,
      delivered: false,
      correction: {
        sessionId: "session-external",
        status: "queued"
      }
    });
    expect(queuedResponse.status).toBe(200);
    expect(queued.corrections).toHaveLength(1);
    expect(statusResponse.status).toBe(200);
    expect(await statusResponse.json()).toMatchObject({
      ok: true,
      correction: { status: "delivered" }
    });
    expect(completedResponse.status).toBe(200);
    expect(snapshotJson.snapshot.managed).toBe(false);
    expect(snapshotJson.snapshot.session).toMatchObject({
      id: "session-external",
      status: "completed",
      pid: 4321,
      injectionSupported: false
    });
    expect(snapshotJson.snapshot.output.map((event: { text: string }) => event.text).join("")).toContain("external shim booted");
  });

  it("appends decision, action, and status timeline events to configured Markdown threads", async () => {
    const vaultPath = await mkdtemp(join(tmpdir(), "river-bridge-timeline-"));
    const threadPath = join(vaultPath, "River", "Threads", "task.md");
    await mkdir(join(vaultPath, "River", "Threads"), { recursive: true });
    await writeFile(threadPath, "# Task\n\n## Timeline\n", "utf8");
    const server = await startBridgeServer({ ...testConfig(), vaultPath }, { providerFactory: fakeProviderFactory("unused") });
    servers.push(server);

    try {
      const decisionResponse = await fetch(`${serverUrl(server)}/v1/threads/timeline`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://127.0.0.1:5174"
        },
        body: JSON.stringify({
          threadId: "River/Threads/task.md",
          event: {
            type: "decision",
            actor: "lead",
            topic: "GUI-only",
            decision: "Use the desktop GUI as the main product shell.",
            status: "accepted"
          }
        })
      });
      const actionResponse = await fetch(`${serverUrl(server)}/v1/threads/timeline`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://127.0.0.1:5174"
        },
        body: JSON.stringify({
          threadId: "River/Threads/task.md",
          event: {
            type: "action",
            actor: "lead",
            text: "Add provider settings page.",
            owner: "GUI",
            status: "open"
          }
        })
      });
      const statusResponse = await fetch(`${serverUrl(server)}/v1/threads/timeline`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://127.0.0.1:5174"
        },
        body: JSON.stringify({
          threadId: "River/Threads/task.md",
          event: {
            type: "status-change",
            actor: "lead",
            from: "waiting",
            to: "active"
          }
        })
      });
      const markdown = await readFile(threadPath, "utf8");

      expect(decisionResponse.status).toBe(200);
      expect(actionResponse.status).toBe(200);
      expect(statusResponse.status).toBe(200);
      expect(markdown).toContain("GUI-only");
      expect(markdown).toContain("Add provider settings page.");
      expect(markdown).toContain("- owner: GUI");
      expect(markdown).toContain("- from: waiting");
      expect(markdown).toContain("- to: active");
    } finally {
      await rm(vaultPath, { recursive: true, force: true });
    }
  });

  it("launches managed agent processes and injects corrections into stdin", async () => {
    const directory = await mkdtemp(join(tmpdir(), "river-bridge-managed-agent-"));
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
    const agentProcessManager = new AgentProcessManager({ registry, loadPtyFactory: async () => undefined });
    const server = await startBridgeServer(testConfig(), {
      providerFactory: fakeProviderFactory("unused"),
      agentSessionRegistry: registry,
      agentProcessManager
    });

    try {
      const launchResponse = await fetch(`${serverUrl(server)}/v1/agent-sessions/launch`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://127.0.0.1:5174"
        },
        body: JSON.stringify({
          id: "session-managed",
          agentType: "generic-cli",
          command: process.execPath,
          args: [scriptPath],
          repo: "repo",
          worktree: directory,
          threadId: "River/Threads/task.md"
        })
      });
      const correctionResponse = await fetch(`${serverUrl(server)}/v1/agent-sessions/session-managed/corrections`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://127.0.0.1:5174"
        },
        body: JSON.stringify({ message: "Apply reviewer guidance." })
      });

      await waitForFileText(inputPath, "Apply reviewer guidance.");

      expect(launchResponse.status).toBe(200);
      expect(await launchResponse.json()).toMatchObject({
        ok: true,
        managed: {
          transport: "stdio",
          injectionSupported: true,
          session: {
            id: "session-managed",
            transport: "stdio",
            injectionSupported: true
          }
        }
      });
      expect(correctionResponse.status).toBe(200);
      expect(await correctionResponse.json()).toMatchObject({
        ok: true,
        delivered: true,
        correction: {
          sessionId: "session-managed",
          status: "delivered"
        }
      });
    } finally {
      await agentProcessManager.shutdown();
      await closeServer(server);
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("serves agent runtime snapshots with output and workspace state", async () => {
    const directory = await mkdtemp(join(tmpdir(), "river-bridge-agent-snapshot-"));
    const scriptPath = join(directory, "agent.js");
    await writeFile(join(directory, "tracked.txt"), "before\n", "utf8");
    await writeFile(
      scriptPath,
      [
        "console.log('agent booted');",
        "console.error('agent warning');",
        "setInterval(() => {}, 1000);"
      ].join("\n"),
      "utf8"
    );
    await runGit(directory, ["init"]);
    await runGit(directory, ["config", "user.email", "river@example.test"]);
    await runGit(directory, ["config", "user.name", "River"]);
    await runGit(directory, ["add", "tracked.txt"]);
    await runGit(directory, ["commit", "-m", "tests passed"]);
    await writeFile(join(directory, "tracked.txt"), "after\n", "utf8");
    const registry = new InMemoryBridgeAgentSessionRegistry();
    const agentProcessManager = new AgentProcessManager({ registry, loadPtyFactory: async () => undefined });
    const server = await startBridgeServer(testConfig(), {
      providerFactory: fakeProviderFactory("unused"),
      agentSessionRegistry: registry,
      agentProcessManager
    });

    try {
      await fetch(`${serverUrl(server)}/v1/agent-sessions/launch`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://127.0.0.1:5174"
        },
        body: JSON.stringify({
          id: "session-snapshot",
          agentType: "generic-cli",
          command: process.execPath,
          args: [scriptPath],
          repo: "repo",
          worktree: directory,
          threadId: "River/Threads/task.md",
          transport: "stdio"
        })
      });
      await waitFor(() => agentProcessManager.getCapturedOutput("session-snapshot").length > 0);

      const snapshotResponse = await fetch(`${serverUrl(server)}/v1/agent-sessions/session-snapshot/snapshot`, {
        headers: { Origin: "http://127.0.0.1:5174" }
      });
      const json = await snapshotResponse.json();

      expect(snapshotResponse.status).toBe(200);
      expect(json.snapshot.managed).toBe(true);
      expect(json.snapshot.output.map((event: { text: string }) => event.text).join("")).toContain("agent booted");
      expect(json.snapshot.changedFiles).toContain("tracked.txt");
      expect(json.snapshot.gitDiff).toContain("tracked.txt");
      expect(json.snapshot.testResult).toBe("passed");
      expect(json.snapshot.testSummary).toContain("tests passed");
    } finally {
      await agentProcessManager.shutdown();
      await closeServer(server);
      await rm(directory, { recursive: true, force: true });
    }
  }, 30000);

  it("rejects untrusted browser origins", async () => {
    const server = await startBridgeServer(testConfig(), { providerFactory: fakeProviderFactory("unused") });
    servers.push(server);

    const response = await fetch(`${serverUrl(server)}/v1/river/ask`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://evil.example"
      },
      body: JSON.stringify({ messages: [{ role: "user", content: "Hello" }] })
    });

    expect(response.status).toBe(403);
  });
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

function fakeProviderFactory(text: string): () => ModelProvider {
  return () => fakeProvider(text);
}

function fakeProvider(text: string): ModelProvider {
  return {
    id: "openai",
    profile: testConfig().providers[0],
    complete: vi.fn().mockResolvedValue({ text })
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

async function closeServer(server: { close: (callback: (error?: Error) => void) => void }): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

async function runGit(cwd: string, args: string[]): Promise<void> {
  const { execFile } = await import("node:child_process");
  await new Promise<void>((resolve, reject) => {
    execFile("git", args, { cwd, windowsHide: true }, (error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

async function waitFor(predicate: () => Promise<boolean> | boolean): Promise<void> {
  const startedAt = Date.now();
  while (Date.now() - startedAt < 2000) {
    if (await predicate()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("Timed out waiting for condition");
}
