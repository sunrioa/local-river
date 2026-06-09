import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from "node:child_process";
import { existsSync } from "node:fs";
import { hostname } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import type { Readable, Writable } from "node:stream";
import type {
  RiverAgentCorrection,
  RiverAgentCorrectionMode,
  RiverAgentSession,
  RiverAgentTransport,
  RiverAgentType
} from "../../../src/core/schema/agentSession";
import type { AgentOutputEvent } from "./agentProcessManager";

export interface AgentShimOptions {
  id?: string;
  bridgeUrl: string;
  token?: string;
  agentType: RiverAgentType;
  command: string;
  args: string[];
  repo: string;
  worktree: string;
  threadId: string;
  branch?: string;
  user?: string;
  device?: string;
  initialPrompt?: string;
  transport: RiverAgentTransport | "auto";
  pollIntervalMs?: number;
  input?: Readable;
  output?: Writable;
  errorOutput?: Writable;
  fetchImpl?: typeof fetch;
  spawnImpl?: typeof spawn;
  env?: NodeJS.ProcessEnv;
}

export interface AgentShimResult {
  sessionId: string;
  exitCode: number | null;
  signal?: NodeJS.Signals | null;
}

interface QueuedCorrectionsResponse {
  ok: true;
  corrections: RiverAgentCorrection[];
}

interface RegisterSessionResponse {
  ok: true;
  session: RiverAgentSession;
}

interface LocalAgentProcessHandle {
  pid?: number;
  transport: RiverAgentTransport;
  canWrite(): boolean;
  write(data: string): void;
  kill(): void;
  onData(callback: (event: AgentOutputEvent) => void): void;
  waitForExit(): Promise<{ exitCode: number | null; signal?: NodeJS.Signals | null }>;
  dispose(): void;
}

export function parseAgentShimArgs(args: string[], env: NodeJS.ProcessEnv = process.env, cwd = process.cwd()): AgentShimOptions {
  const values = new Map<string, string>();
  const passthrough: string[] = [];
  let collectingPassthrough = false;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (collectingPassthrough) {
      passthrough.push(arg);
      continue;
    }
    if (arg === "--") {
      collectingPassthrough = true;
      continue;
    }
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const value = args[index + 1];
      if (!value || value.startsWith("--")) {
        throw new Error(`Missing value for --${key}`);
      }
      values.set(key, value);
      index += 1;
      continue;
    }
    passthrough.push(arg);
  }

  const agentType = parseAgentType(values.get("agent") ?? values.get("agentType") ?? "codex");
  const command = values.get("command") ?? passthrough[0] ?? defaultCommand(agentType);
  const commandArgs = values.get("command") ? passthrough : passthrough.slice(1);
  const worktree = resolve(cwd, values.get("worktree") ?? cwd);
  const threadId = values.get("thread") ?? env.RIVER_THREAD_ID;
  if (!threadId) {
    throw new Error("Missing --thread River/Threads/<task>.md");
  }

  return {
    id: values.get("id"),
    bridgeUrl: normalizeBridgeUrl(values.get("bridge") ?? env.RIVER_BRIDGE_URL ?? "http://127.0.0.1:8787"),
    token: values.get("token") ?? env.RIVER_BRIDGE_TOKEN,
    agentType,
    command,
    args: commandArgs,
    repo: values.get("repo") ?? basename(worktree),
    worktree,
    threadId,
    branch: values.get("branch"),
    user: values.get("user") ?? env.USERNAME ?? env.USER,
    device: values.get("device"),
    initialPrompt: values.get("prompt"),
    transport: parseTransport(values.get("transport") ?? defaultTransport(agentType)),
    pollIntervalMs: values.has("poll") ? parsePositiveInteger(values.get("poll"), "poll") : undefined
  };
}

export async function runAgentShim(options: AgentShimOptions): Promise<AgentShimResult> {
  const bridgeUrl = normalizeBridgeUrl(options.bridgeUrl);
  const fetchImpl = options.fetchImpl ?? getGlobalFetch();
  const sessionId = options.id?.trim() || createSessionId(options.agentType);
  const input = options.input ?? process.stdin;
  const output = options.output ?? process.stdout;
  const errorOutput = options.errorOutput ?? process.stderr;
  const pendingSideEffects = new Set<Promise<void>>();
  const trackSideEffect = (effect: Promise<unknown>) => {
    const tracked = effect
      .catch((error) => {
        writeStream(errorOutput, `[River shim] Bridge sync failed: ${error instanceof Error ? error.message : String(error)}\n`);
      })
      .then(() => undefined)
      .finally(() => pendingSideEffects.delete(tracked));
    pendingSideEffects.add(tracked);
  };

  await registerSession(fetchImpl, bridgeUrl, options.token, {
    id: sessionId,
    status: "queued",
    repo: options.repo,
    branch: options.branch,
    worktree: options.worktree,
    agentType: options.agentType,
    agentLabel: defaultAgentLabel(options.agentType),
    threadId: options.threadId,
    user: options.user,
    device: options.device ?? hostname(),
    startedAt: new Date().toISOString(),
    lastPrompt: options.initialPrompt
  });

  let handle: LocalAgentProcessHandle;
  try {
    handle = await launchLocalAgentProcess({
      command: options.command,
      args: options.args,
      cwd: options.worktree,
      env: {
        ...process.env,
        ...options.env,
        RIVER_AGENT_SESSION_ID: sessionId,
        RIVER_THREAD_ID: options.threadId
      },
      transport: options.transport,
      input,
      output,
      errorOutput,
      spawnImpl: options.spawnImpl ?? spawn
    });
  } catch (error) {
    await updateSessionStatus(fetchImpl, bridgeUrl, options.token, sessionId, {
      status: "failed",
      injectionSupported: false
    });
    throw error;
  }

  handle.onData((event) => {
    trackSideEffect(postOutput(fetchImpl, bridgeUrl, options.token, sessionId, event));
  });
  await updateSessionStatus(fetchImpl, bridgeUrl, options.token, sessionId, {
    status: "running",
    pid: handle.pid,
    transport: handle.transport,
    injectionSupported: true
  });

  if (options.initialPrompt?.trim()) {
    handle.write(ensureTrailingLineBreak(options.initialPrompt, handle.transport));
  }

  let polling = false;
  let stopped = false;
  const deliveredCorrections = new Set<string>();
  const pollCorrections = async () => {
    if (polling || stopped) {
      return;
    }
    polling = true;
    try {
      const corrections = await fetchQueuedCorrections(fetchImpl, bridgeUrl, options.token, sessionId);
      for (const correction of corrections) {
        if (deliveredCorrections.has(correction.id)) {
          continue;
        }
        const delivered = deliverCorrection(handle, correction);
        deliveredCorrections.add(correction.id);
        await updateCorrectionStatus(fetchImpl, bridgeUrl, options.token, sessionId, correction.id, delivered ? "delivered" : "failed");
        if (correction.mode === "stop" && delivered) {
          handle.kill();
        }
      }
    } catch (error) {
      writeStream(errorOutput, `[River shim] Correction poll failed: ${error instanceof Error ? error.message : String(error)}\n`);
    } finally {
      polling = false;
    }
  };

  const interval = setInterval(() => void pollCorrections(), options.pollIntervalMs ?? 1000);
  void pollCorrections();

  const exit = await handle.waitForExit();
  stopped = true;
  clearInterval(interval);
  handle.dispose();
  await drainSideEffects(pendingSideEffects);

  await postOutput(fetchImpl, bridgeUrl, options.token, sessionId, {
    stream: "river",
    text: "[River] Agent process exited.",
    timestamp: new Date().toISOString()
  });
  await updateSessionStatus(fetchImpl, bridgeUrl, options.token, sessionId, {
    status: exit.exitCode === 0 ? "completed" : "failed",
    pid: handle.pid,
    transport: handle.transport,
    injectionSupported: false
  });

  return {
    sessionId,
    exitCode: exit.exitCode,
    signal: exit.signal
  };
}

async function launchLocalAgentProcess(input: {
  command: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  transport: RiverAgentTransport | "auto";
  input: Readable;
  output: Writable;
  errorOutput: Writable;
  spawnImpl: typeof spawn;
}): Promise<LocalAgentProcessHandle> {
  if (input.transport !== "stdio") {
    const ptyFactory = await loadOptionalPtyFactory();
    if (ptyFactory) {
      try {
        return createPtyHandle({
          ptyFactory,
          command: input.command,
          args: input.args,
          cwd: input.cwd,
          env: input.env,
          input: input.input,
          output: input.output
        });
      } catch (error) {
        if (input.transport === "pty") {
          throw error;
        }
        writeStream(input.errorOutput, `[River shim] PTY unavailable, falling back to stdio: ${error instanceof Error ? error.message : String(error)}\n`);
      }
    } else if (input.transport === "pty") {
      throw new Error("PTY transport was requested but node-pty is not installed or could not be loaded.");
    }
  }

  return createStdioHandle({
    command: input.command,
    args: input.args,
    cwd: input.cwd,
    env: input.env,
    input: input.input,
    output: input.output,
    errorOutput: input.errorOutput,
    spawnImpl: input.spawnImpl
  });
}

function createStdioHandle(input: {
  command: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  input: Readable;
  output: Writable;
  errorOutput: Writable;
  spawnImpl: typeof spawn;
}): LocalAgentProcessHandle {
  const child = input.spawnImpl(input.command, input.args, {
    cwd: input.cwd,
    shell: shouldUseShell(input.command),
    env: input.env,
    windowsHide: false
  }) as ChildProcessWithoutNullStreams;
  const events: AgentOutputEvent[] = [];
  const subscribers: Array<(event: AgentOutputEvent) => void> = [];
  const publish = (event: AgentOutputEvent) => {
    events.push(event);
    for (const subscriber of subscribers) {
      subscriber(event);
    }
  };
  const onInput = (chunk: Buffer | string) => {
    if (child.stdin.writable) {
      child.stdin.write(chunk);
    }
  };
  input.input.on("data", onInput);
  child.stdout.on("data", (chunk) => {
    input.output.write(chunk);
    publish({ stream: "stdout", text: chunk.toString("utf8"), timestamp: new Date().toISOString() });
  });
  child.stderr.on("data", (chunk) => {
    input.errorOutput.write(chunk);
    publish({ stream: "stderr", text: chunk.toString("utf8"), timestamp: new Date().toISOString() });
  });
  const exit = new Promise<{ exitCode: number | null; signal?: NodeJS.Signals | null }>((resolve) => {
    child.once("error", (error) => {
      input.errorOutput.write(`[River shim] Agent process failed: ${error.message}\n`);
      resolve({ exitCode: 1, signal: null });
    });
    child.once("exit", (exitCode, signal) => resolve({ exitCode, signal }));
  });

  return {
    pid: child.pid,
    transport: "stdio",
    canWrite: () => !child.killed && child.stdin.writable,
    write: (data) => {
      child.stdin.write(data);
    },
    kill: () => {
      if (!child.killed && child.exitCode === null) {
        child.kill();
      }
    },
    onData: (callback) => {
      for (const event of events) {
        callback(event);
      }
      subscribers.push(callback);
    },
    waitForExit: () => exit,
    dispose: () => {
      input.input.off("data", onInput);
    }
  };
}

function createPtyHandle(input: {
  ptyFactory: PtyFactory;
  command: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  input: Readable;
  output: Writable;
}): LocalAgentProcessHandle {
  const launchCommand = resolvePtyLaunchCommand(input.command, input.args);
  const ptyProcess = input.ptyFactory.spawn(launchCommand.command, launchCommand.args, {
    name: "xterm-256color",
    cols: getTerminalSize("columns", 120),
    rows: getTerminalSize("rows", 36),
    cwd: input.cwd,
    env: input.env
  });
  const subscribers: Array<(event: AgentOutputEvent) => void> = [];
  const events: AgentOutputEvent[] = [];
  let exited = false;
  const publish = (data: string) => {
    input.output.write(data);
    const event = { stream: "terminal", text: data, timestamp: new Date().toISOString() } satisfies AgentOutputEvent;
    events.push(event);
    for (const subscriber of subscribers) {
      subscriber(event);
    }
  };
  const onInput = (chunk: Buffer | string) => {
    if (!exited) {
      ptyProcess.write(chunk.toString());
    }
  };
  const restoreRawMode = enableRawModeIfAvailable(input.input);
  input.input.on("data", onInput);
  if (ptyProcess.onData) {
    ptyProcess.onData(publish);
  } else {
    ptyProcess.on?.("data", publish);
  }
  const exit = new Promise<{ exitCode: number | null; signal?: NodeJS.Signals | null }>((resolve) => {
    const onExit = (eventOrCode: { exitCode: number; signal?: number } | number) => {
      exited = true;
      const exitCode = typeof eventOrCode === "number" ? eventOrCode : eventOrCode.exitCode;
      resolve({ exitCode, signal: null });
    };
    if (ptyProcess.onExit) {
      ptyProcess.onExit(onExit);
      return;
    }
    ptyProcess.on?.("exit", onExit);
  });

  return {
    pid: ptyProcess.pid,
    transport: "pty",
    canWrite: () => !exited,
    write: (data) => ptyProcess.write(data),
    kill: () => {
      if (!exited) {
        ptyProcess.kill();
      }
    },
    onData: (callback) => {
      for (const event of events) {
        callback(event);
      }
      subscribers.push(callback);
    },
    waitForExit: () => exit,
    dispose: () => {
      input.input.off("data", onInput);
      restoreRawMode();
    }
  };
}

function deliverCorrection(handle: LocalAgentProcessHandle, correction: RiverAgentCorrection): boolean {
  if (correction.mode === "comment") {
    return true;
  }
  if (!handle.canWrite()) {
    return false;
  }

  handle.write(formatInjectedPrompt(correction.message, correction.mode, handle.transport));
  return true;
}

async function registerSession(
  fetchImpl: typeof fetch,
  bridgeUrl: string,
  token: string | undefined,
  body: {
    id: string;
    status: RiverAgentSession["status"];
    repo: string;
    branch?: string;
    worktree: string;
    agentType: RiverAgentType;
    agentLabel: string;
    threadId: string;
    user?: string;
    device?: string;
    startedAt: string;
    lastPrompt?: string;
  }
): Promise<RiverAgentSession> {
  const response = await fetchImpl(`${bridgeUrl}/v1/agent-sessions`, {
    method: "POST",
    headers: bridgeHeaders(token),
    body: JSON.stringify(body)
  });
  const json = await readBridgeJson<RegisterSessionResponse>(response, "Agent session registration failed");
  return json.session;
}

async function updateSessionStatus(
  fetchImpl: typeof fetch,
  bridgeUrl: string,
  token: string | undefined,
  sessionId: string,
  body: {
    status: RiverAgentSession["status"];
    pid?: number;
    transport?: RiverAgentTransport;
    injectionSupported?: boolean;
  }
): Promise<void> {
  const response = await fetchImpl(`${bridgeUrl}/v1/agent-sessions/${encodeURIComponent(sessionId)}/status`, {
    method: "POST",
    headers: bridgeHeaders(token),
    body: JSON.stringify(body)
  });
  await readBridgeJson(response, "Agent session status update failed");
}

async function postOutput(
  fetchImpl: typeof fetch,
  bridgeUrl: string,
  token: string | undefined,
  sessionId: string,
  event: AgentOutputEvent
): Promise<void> {
  const response = await fetchImpl(`${bridgeUrl}/v1/agent-sessions/${encodeURIComponent(sessionId)}/output`, {
    method: "POST",
    headers: bridgeHeaders(token),
    body: JSON.stringify(event)
  });
  await readBridgeJson(response, "Agent output sync failed");
}

async function fetchQueuedCorrections(
  fetchImpl: typeof fetch,
  bridgeUrl: string,
  token: string | undefined,
  sessionId: string
): Promise<RiverAgentCorrection[]> {
  const response = await fetchImpl(`${bridgeUrl}/v1/agent-sessions/${encodeURIComponent(sessionId)}/corrections?status=queued`, {
    method: "GET",
    headers: bridgeHeaders(token)
  });
  const json = await readBridgeJson<QueuedCorrectionsResponse>(response, "Agent correction poll failed");
  return json.corrections;
}

async function updateCorrectionStatus(
  fetchImpl: typeof fetch,
  bridgeUrl: string,
  token: string | undefined,
  sessionId: string,
  correctionId: string,
  status: RiverAgentCorrection["status"]
): Promise<void> {
  const response = await fetchImpl(`${bridgeUrl}/v1/agent-sessions/${encodeURIComponent(sessionId)}/corrections/${encodeURIComponent(correctionId)}/status`, {
    method: "POST",
    headers: bridgeHeaders(token),
    body: JSON.stringify({ status })
  });
  await readBridgeJson(response, "Agent correction status update failed");
}

async function readBridgeJson<T = unknown>(response: Response, label: string): Promise<T> {
  const text = await response.text();
  const json = text.trim() ? (JSON.parse(text) as T) : (undefined as T);
  if (!response.ok) {
    const error = json && typeof json === "object" && "error" in json && typeof (json as { error?: unknown }).error === "string"
      ? (json as { error: string }).error
      : `${label} with status ${response.status}`;
    throw new Error(error);
  }
  return json;
}

function parseAgentType(value: string): RiverAgentType {
  if (value === "claude" || value === "claude-code") {
    return "claude-code";
  }
  if (value === "generic" || value === "generic-cli") {
    return "generic-cli";
  }
  return "codex";
}

function parseTransport(value: string): RiverAgentTransport | "auto" {
  if (value === "auto" || value === "stdio" || value === "pty") {
    return value;
  }
  throw new Error("transport must be auto, pty, or stdio.");
}

function parsePositiveInteger(value: string | undefined, label: string): number {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${label} must be a positive integer.`);
  }
  return parsed;
}

function defaultCommand(type: RiverAgentType): string {
  if (type === "claude-code") {
    return "claude";
  }
  if (type === "generic-cli") {
    return process.platform === "win32" ? "cmd" : "sh";
  }
  return "codex";
}

function defaultTransport(type: RiverAgentType): RiverAgentTransport | "auto" {
  return type === "generic-cli" ? "auto" : "pty";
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

function createSessionId(agentType: RiverAgentType): string {
  const timestamp = new Date().toISOString().replace(/[^0-9]/g, "").slice(0, 14);
  const suffix = Math.random().toString(36).slice(2, 8);
  return `session-${agentType.replace(/[^a-z0-9]+/gi, "-")}-${timestamp}-${suffix}`;
}

function normalizeBridgeUrl(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

function bridgeHeaders(token: string | undefined): Record<string, string> {
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

function getGlobalFetch(): typeof fetch {
  if (typeof globalThis.fetch !== "function") {
    throw new Error("fetch is not available in this runtime");
  }
  return globalThis.fetch.bind(globalThis) as typeof fetch;
}

function writeStream(stream: Writable, value: string): void {
  stream.write(value);
}

async function drainSideEffects(pendingSideEffects: Set<Promise<void>>): Promise<void> {
  while (pendingSideEffects.size > 0) {
    await Promise.allSettled([...pendingSideEffects]);
  }
}

function formatInjectedPrompt(message: string, mode: RiverAgentCorrectionMode, transport: RiverAgentTransport): string {
  const lineBreak = transport === "pty" ? "\r" : "\n";
  return [
    "",
    `[River reviewer correction: ${mode}]`,
    message.trim(),
    "[/River reviewer correction]"
  ].join(lineBreak) + lineBreak;
}

function ensureTrailingLineBreak(value: string, transport: RiverAgentTransport): string {
  const lineBreak = transport === "pty" ? "\r" : "\n";
  return value.endsWith("\n") || value.endsWith("\r") ? value : `${value}${lineBreak}`;
}

function shouldUseShell(command: string): boolean {
  return process.platform === "win32" && !/\.(exe|cmd|bat)$/i.test(command);
}

interface ResolvedPtyLaunchCommand {
  command: string;
  args: string[];
}

function resolvePtyLaunchCommand(command: string, args: string[]): ResolvedPtyLaunchCommand {
  if (process.platform !== "win32") {
    return { command, args };
  }

  const resolvedCommand = resolveWindowsPtyCommand(command);
  if (/\.ps1$/i.test(resolvedCommand)) {
    return {
      command: resolvePowerShellExecutable(),
      args: ["-NoLogo", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", resolvedCommand, ...args]
    };
  }

  if (/\.(cmd|bat)$/i.test(resolvedCommand)) {
    return {
      command: process.env.ComSpec || "cmd.exe",
      args: ["/d", "/s", "/c", buildCmdCommandLine(resolvedCommand, args)]
    };
  }

  return {
    command: resolvedCommand,
    args
  };
}

function resolveWindowsPtyCommand(command: string): string {
  if (isPathLike(command) || extname(command)) {
    return findPowerShellShim(command) ?? command;
  }

  const candidates = spawnSync("where.exe", [command], {
    encoding: "utf8",
    windowsHide: true
  });
  if (candidates.status !== 0 || !candidates.stdout) {
    return findPowerShellShim(command) ?? command;
  }

  const paths = candidates.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return (
    paths.map(findPowerShellShim).find((candidate): candidate is string => Boolean(candidate)) ??
    paths.find((candidate) => /\.exe$/i.test(candidate)) ??
    paths.find((candidate) => /\.cmd$/i.test(candidate)) ??
    paths.find((candidate) => /\.bat$/i.test(candidate)) ??
    paths[0] ??
    command
  );
}

function findPowerShellShim(command: string): string | undefined {
  if (/\.ps1$/i.test(command) && existsSync(command)) {
    return command;
  }

  const withoutExtension = command.replace(/\.(cmd|bat|exe)$/i, "");
  const sibling = `${withoutExtension}.ps1`;
  if (existsSync(sibling)) {
    return sibling;
  }

  if (!isPathLike(command) && !extname(command)) {
    const pathEntries = (process.env.PATH ?? "").split(";");
    return pathEntries.map((entry) => join(entry, `${command}.ps1`)).find((candidate) => existsSync(candidate));
  }

  const siblingInDirectory = join(dirname(command), `${basename(command, extname(command))}.ps1`);
  return existsSync(siblingInDirectory) ? siblingInDirectory : undefined;
}

function resolvePowerShellExecutable(): string {
  return (
    resolveWindowsExecutable("pwsh.exe") ??
    resolveWindowsExecutable("powershell.exe") ??
    join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe")
  );
}

function resolveWindowsExecutable(command: string): string | undefined {
  const candidates = spawnSync("where.exe", [command], {
    encoding: "utf8",
    windowsHide: true
  });
  if (candidates.status !== 0 || !candidates.stdout) {
    return undefined;
  }

  return candidates.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /\.exe$/i.test(line))[0];
}

function isPathLike(command: string): boolean {
  return /[\\/]/.test(command) || /^[a-z]:/i.test(command);
}

function quoteCmdArg(value: string): string {
  if (value.length === 0) {
    return "\"\"";
  }

  return `"${value.replace(/(["^&|<>])/g, "^$1")}"`;
}

function buildCmdCommandLine(command: string, args: string[]): string {
  return [command, ...args].map(quoteCmdArg).join(" ");
}

function getTerminalSize(key: "columns" | "rows", fallback: number): number {
  const value = process.stdout[key];
  return typeof value === "number" && value > 0 ? value : fallback;
}

function enableRawModeIfAvailable(input: Readable): () => void {
  const maybeTty = input as Readable & { isTTY?: boolean; setRawMode?: (enabled: boolean) => void };
  if (!maybeTty.isTTY || typeof maybeTty.setRawMode !== "function") {
    return () => undefined;
  }

  maybeTty.setRawMode(true);
  return () => maybeTty.setRawMode?.(false);
}

interface PtySpawnOptions {
  name: string;
  cols: number;
  rows: number;
  cwd: string;
  env: NodeJS.ProcessEnv;
}

interface PtyProcess {
  pid?: number;
  write(data: string): void;
  kill(): void;
  onData?: (callback: (data: string) => void) => void;
  onExit?: (callback: (event: { exitCode: number; signal?: number }) => void) => void;
  on?: (event: "exit" | "data", callback: ((exitCode: number) => void) | ((data: string) => void)) => void;
}

interface PtyFactory {
  spawn(command: string, args: string[], options: PtySpawnOptions): PtyProcess;
}

async function loadOptionalPtyFactory(): Promise<PtyFactory | undefined> {
  for (const specifier of ["node-pty", "@homebridge/node-pty-prebuilt-multiarch", "node-pty-prebuilt-multiarch"]) {
    try {
      const loaded = await dynamicImport(specifier);
      const factory = normalizePtyFactory(loaded);
      if (factory) {
        return factory;
      }
    } catch {
      // PTY support is optional for the shim.
    }
  }

  return undefined;
}

function normalizePtyFactory(value: unknown): PtyFactory | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  const directSpawn = (value as { spawn?: unknown }).spawn;
  if (typeof directSpawn === "function") {
    return { spawn: directSpawn as PtyFactory["spawn"] };
  }

  const defaultExport = (value as { default?: unknown }).default;
  if (defaultExport && typeof defaultExport === "object" && typeof (defaultExport as { spawn?: unknown }).spawn === "function") {
    return { spawn: (defaultExport as { spawn: PtyFactory["spawn"] }).spawn };
  }

  return undefined;
}

const dynamicImport = new Function("specifier", "return import(specifier)") as (specifier: string) => Promise<unknown>;
