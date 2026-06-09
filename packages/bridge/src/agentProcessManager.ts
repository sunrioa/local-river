import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from "node:child_process";
import { existsSync } from "node:fs";
import { hostname } from "node:os";
import { basename, dirname, extname, join } from "node:path";
import type { RiverAgentSession, RiverAgentTransport, RiverAgentType } from "../../../src/core/schema/agentSession";
import { createTimelineEventId } from "../../../src/core/timeline";
import type { BridgeAgentSessionRegistry } from "./agentSessionRegistry";
import { collectAgentWorkspaceSnapshot, type BridgeAgentWorkspaceSnapshot } from "./agentWorkspaceSnapshot";
import type { BridgeEventBus } from "./eventBus";
import type { BridgeThreadTimelineStore } from "./threadTimelineStore";

export interface LaunchAgentSessionInput {
  id?: string;
  agentType: RiverAgentType;
  command?: string;
  args?: string[];
  repo: string;
  branch?: string;
  worktree: string;
  threadId: string;
  user?: string;
  device?: string;
  initialPrompt?: string;
  transport?: RiverAgentTransport | "auto";
}

export interface ManagedAgentProcess {
  session: RiverAgentSession;
  pid?: number;
  command: string;
  args: string[];
  transport: RiverAgentTransport;
  injectionSupported: boolean;
  startedAt: string;
}

export interface AgentOutputEvent {
  stream: "stdout" | "stderr" | "terminal" | "river";
  text: string;
  timestamp: string;
}

export interface ExternalAgentStatusUpdate {
  status: RiverAgentSession["status"];
  pid?: number;
  transport?: RiverAgentTransport;
  injectionSupported?: boolean;
  changedFiles?: string[];
  testResult?: RiverAgentSession["testResult"];
  lastPrompt?: string;
}

export interface AgentRuntimeSnapshot extends BridgeAgentWorkspaceSnapshot {
  session: RiverAgentSession;
  output: AgentOutputEvent[];
  managed: boolean;
}

export interface AgentProcessManagerOptions {
  registry: BridgeAgentSessionRegistry;
  timelineStore?: BridgeThreadTimelineStore;
  eventBus?: BridgeEventBus;
  spawnImpl?: typeof spawn;
  ptyFactory?: PtyFactory;
  loadPtyFactory?: () => Promise<PtyFactory | undefined>;
}

export class AgentProcessManager {
  private readonly processes = new Map<string, ManagedProcessHandle>();
  private readonly registry: BridgeAgentSessionRegistry;
  private readonly timelineStore?: BridgeThreadTimelineStore;
  private readonly eventBus?: BridgeEventBus;
  private readonly spawnImpl: typeof spawn;
  private readonly injectedPrompts = new Map<string, string[]>();
  private readonly output = new Map<string, AgentOutputEvent[]>();
  private readonly loadPtyFactory: () => Promise<PtyFactory | undefined>;
  private readonly pendingSideEffects = new Set<Promise<void>>();

  constructor(options: AgentProcessManagerOptions) {
    this.registry = options.registry;
    this.timelineStore = options.timelineStore;
    this.eventBus = options.eventBus;
    this.spawnImpl = options.spawnImpl ?? spawn;
    this.loadPtyFactory = options.loadPtyFactory ?? (() => loadOptionalPtyFactory(options.ptyFactory));
  }

  listManagedSessionIds(): string[] {
    return [...this.processes.keys()].sort();
  }

  getCapturedInjectedPrompts(sessionId: string): string[] {
    return this.injectedPrompts.get(sessionId) ?? [];
  }

  getCapturedOutput(sessionId: string): AgentOutputEvent[] {
    return this.output.get(sessionId) ?? [];
  }

  async getSessionRuntimeSnapshot(sessionId: string): Promise<AgentRuntimeSnapshot | undefined> {
    const record = this.registry.get(sessionId);
    if (!record) {
      return undefined;
    }

    const workspace = await collectAgentWorkspaceSnapshot(record.session);
    const snapshot = {
      ...workspace,
      session: {
        ...record.session,
        changedFiles: workspace.changedFiles,
        testResult: workspace.testResult
      },
      output: this.output.get(sessionId) ?? [],
      managed: this.processes.has(sessionId)
    };
    this.eventBus?.publish("agent-runtime-snapshot", { snapshot });
    return snapshot;
  }

  async launch(input: LaunchAgentSessionInput): Promise<ManagedAgentProcess> {
    const command = input.command?.trim() || defaultCommand(input.agentType);
    const args = input.args ?? [];
    const startedAt = new Date().toISOString();
    const session = await this.registry.register({
      id: input.id,
      status: "running",
      user: input.user,
      device: input.device ?? hostname(),
      repo: input.repo,
      branch: input.branch,
      worktree: input.worktree,
      agentType: input.agentType,
      agentLabel: defaultAgentLabel(input.agentType),
      threadId: input.threadId,
      startedAt,
      updatedAt: startedAt,
      lastPrompt: input.initialPrompt
    });
    let launched: ManagedProcessHandle;
    try {
      launched = await this.launchProcess({
        command,
        args,
        cwd: input.worktree,
        env: {
          ...process.env,
          RIVER_AGENT_SESSION_ID: session.id,
          RIVER_THREAD_ID: session.threadId
        },
        transport: input.transport ?? defaultTransport(input.agentType)
      });
    } catch (error) {
      await this.registry.register({
        ...sessionToRegisterInput(session),
        status: "failed",
        injectionSupported: false,
        updatedAt: new Date().toISOString()
      });
      throw error;
    }
    const runningSession = await this.registry.register({
      ...sessionToRegisterInput(session),
      status: "running",
      pid: launched.pid,
      transport: launched.transport,
      injectionSupported: launched.injectionSupported,
      updatedAt: startedAt
    });
    this.eventBus?.publish("agent-session-launched", { session: runningSession });

    this.processes.set(runningSession.id, launched);
    launched.onData?.((event) => {
      this.appendOutput(runningSession.id, event);
      this.eventBus?.publish("agent-session-output", { sessionId: runningSession.id, event });
      this.trackSideEffect(this.appendTimelineAgentOutput(runningSession, event));
    });
    launched.onExit(() => {
      this.processes.delete(runningSession.id);
      const exitEvent = {
        stream: "river",
        text: "[River] Agent process exited.",
        timestamp: new Date().toISOString()
      } satisfies AgentOutputEvent;
      this.appendOutput(runningSession.id, exitEvent);
      this.trackSideEffect(this.appendTimelineAgentOutput(runningSession, exitEvent));
      this.trackSideEffect(
        this.registry.register({
          ...sessionToRegisterInput(runningSession),
          status: "completed",
          pid: launched.pid,
          transport: launched.transport,
          injectionSupported: false,
          updatedAt: new Date().toISOString()
        })
      );
      this.eventBus?.publish("agent-session-exit", { sessionId: runningSession.id, status: "completed" });
    });
    launched.onError?.((error) => {
      this.processes.delete(runningSession.id);
      this.appendOutput(runningSession.id, {
        stream: "river",
        text: `[River] Agent process failed: ${error.message}`,
        timestamp: new Date().toISOString()
      });
      this.trackSideEffect(
        this.registry.register({
          ...sessionToRegisterInput(runningSession),
          status: "failed",
          pid: launched.pid,
          transport: launched.transport,
          injectionSupported: false,
          updatedAt: new Date().toISOString()
        })
      );
      this.eventBus?.publish("agent-session-exit", { sessionId: runningSession.id, status: "failed" });
    });

    if (input.initialPrompt?.trim()) {
      this.writeToProcess(runningSession.id, input.initialPrompt);
    }

    return {
      session: runningSession,
      pid: launched.pid,
      command,
      args,
      transport: launched.transport,
      injectionSupported: launched.injectionSupported,
      startedAt
    };
  }

  async injectCorrection(sessionId: string, message: string): Promise<boolean> {
    return this.writeToProcess(sessionId, message);
  }

  async recordExternalOutput(sessionId: string, event: AgentOutputEvent): Promise<AgentOutputEvent | undefined> {
    const record = this.registry.get(sessionId);
    if (!record) {
      return undefined;
    }

    const sanitized = sanitizeOutputEvent(event);
    this.appendOutput(sessionId, sanitized);
    this.eventBus?.publish("agent-session-output", { sessionId, event: sanitized });
    this.trackSideEffect(this.appendTimelineAgentOutput(record.session, sanitized));
    return sanitized;
  }

  async updateExternalSessionStatus(sessionId: string, update: ExternalAgentStatusUpdate): Promise<RiverAgentSession | undefined> {
    const record = this.registry.get(sessionId);
    if (!record) {
      return undefined;
    }

    const updatedAt = new Date().toISOString();
    const session = await this.registry.register({
      ...sessionToRegisterInput(record.session),
      status: update.status,
      ...(update.pid !== undefined ? { pid: update.pid } : {}),
      ...(update.transport ? { transport: update.transport } : {}),
      ...(update.injectionSupported !== undefined ? { injectionSupported: update.injectionSupported } : {}),
      ...(update.changedFiles ? { changedFiles: update.changedFiles } : {}),
      ...(update.testResult ? { testResult: update.testResult } : {}),
      ...(update.lastPrompt ? { lastPrompt: update.lastPrompt } : {}),
      updatedAt
    });
    if (isTerminalStatus(session.status)) {
      this.eventBus?.publish("agent-session-exit", { sessionId: session.id, status: session.status });
    } else {
      this.eventBus?.publish("agent-session-registered", { session });
    }
    return session;
  }

  async recordExternalCorrectionDelivery(sessionId: string, message: string, delivered: boolean): Promise<void> {
    const record = this.registry.get(sessionId);
    if (!record) {
      return;
    }

    await this.appendTimelineAgentCorrection(record.session, message, delivered);
    this.eventBus?.publish("agent-session-correction", { sessionId, delivered });
  }

  async shutdown(): Promise<void> {
    const processes = [...this.processes.values()];
    for (const child of processes) {
      child.kill();
    }

    await Promise.all(
      processes.map(
        (child) =>
          new Promise<void>((resolve) => {
            if (child.exitCode() !== null) {
              resolve();
              return;
            }
            child.onExit(() => resolve());
            setTimeout(resolve, 1000);
          })
      )
    );
    this.processes.clear();
    await this.drainSideEffects();
  }

  private writeToProcess(sessionId: string, message: string): boolean {
    const child = this.processes.get(sessionId);
    if (!child || !child.canWrite()) {
      return false;
    }

    const prompt = formatInjectedPrompt(message, child.transport);
    child.write(prompt);
    this.injectedPrompts.set(sessionId, [...(this.injectedPrompts.get(sessionId) ?? []), prompt]);
    this.appendOutput(sessionId, {
      stream: "river",
      text: `[River injected]\n${message.trim()}`,
      timestamp: new Date().toISOString()
    });
    this.eventBus?.publish("agent-session-correction", { sessionId, delivered: true });
    const record = this.registry.get(sessionId);
    if (record) {
      this.trackSideEffect(this.appendTimelineAgentCorrection(record.session, message, true));
    }
    return true;
  }

  private trackSideEffect(effect: Promise<unknown>): void {
    const tracked = effect
      .catch(() => {
        // Timeline writes and registry refreshes are observability side effects; keep process lifecycle cleanup deterministic.
      })
      .then(() => undefined)
      .finally(() => {
        this.pendingSideEffects.delete(tracked);
      });
    this.pendingSideEffects.add(tracked);
  }

  private async drainSideEffects(): Promise<void> {
    while (this.pendingSideEffects.size > 0) {
      await Promise.allSettled([...this.pendingSideEffects]);
    }
  }

  private appendOutput(sessionId: string, event: AgentOutputEvent): void {
    const next = [...(this.output.get(sessionId) ?? []), sanitizeOutputEvent(event)];
    this.output.set(sessionId, next.slice(-200));
  }

  private async appendTimelineAgentOutput(session: RiverAgentSession, event: AgentOutputEvent): Promise<void> {
    if (!this.timelineStore || !event.text.trim()) {
      return;
    }

    const sanitized = sanitizeOutputEvent(event);
    await this.timelineStore.append(session.threadId, {
      id: createTimelineEventId("agent-output", sanitized.timestamp),
      type: "agent-output",
      timestamp: sanitized.timestamp,
      actor: session.agent.label,
      sessionId: session.id,
      stream: sanitized.stream,
      summary: `${session.agent.label} ${sanitized.stream}`,
      body: sanitized.text.slice(-2000)
    });
  }

  private async appendTimelineAgentCorrection(session: RiverAgentSession, message: string, delivered: boolean): Promise<void> {
    if (!this.timelineStore) {
      return;
    }

    const timestamp = new Date().toISOString();
    await this.timelineStore.append(session.threadId, {
      id: createTimelineEventId("agent-correction", timestamp),
      type: "agent-correction",
      timestamp,
      actor: "reviewer",
      sessionId: session.id,
      mode: "inject-next-turn",
      delivered,
      summary: "Reviewer correction sent to agent",
      body: message.trim()
    });
  }

  private async launchProcess(input: {
    command: string;
    args: string[];
    cwd: string;
    env: NodeJS.ProcessEnv;
    transport: RiverAgentTransport | "auto";
  }): Promise<ManagedProcessHandle> {
    if (input.transport !== "stdio") {
      const ptyFactory = await this.loadPtyFactory();
      if (ptyFactory) {
        try {
          const launchCommand = resolvePtyLaunchCommand(input.command, input.args);
          const ptyProcess = ptyFactory.spawn(launchCommand.command, launchCommand.args, {
            name: "xterm-256color",
            cols: 120,
            rows: 36,
            cwd: input.cwd,
            env: input.env
          });
          return createPtyProcessHandle(ptyProcess);
        } catch (error) {
          if (input.transport === "pty") {
            throw error;
          }
        }
      } else if (input.transport === "pty") {
        throw new Error("PTY transport was requested but node-pty is not installed or could not be loaded.");
      }
    }

    const child = this.spawnImpl(input.command, input.args, {
      cwd: input.cwd,
      shell: shouldUseShell(input.command),
      env: input.env
    });
    return createStdioProcessHandle(child);
  }
}

interface ManagedProcessHandle {
  pid?: number;
  transport: RiverAgentTransport;
  injectionSupported: boolean;
  canWrite(): boolean;
  write(data: string): void;
  kill(): void;
  exitCode(): number | null;
  onExit(callback: () => void): void;
  onError?(callback: (error: Error) => void): void;
  onData?(callback: (event: AgentOutputEvent) => void): void;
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

function defaultCommand(type: RiverAgentType): string {
  if (type === "codex") {
    return "codex";
  }
  if (type === "claude-code") {
    return "claude";
  }
  return process.platform === "win32" ? "cmd" : "sh";
}

function defaultTransport(type: RiverAgentType): RiverAgentTransport | "auto" {
  return type === "generic-cli" ? "auto" : "pty";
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

function defaultAgentLabel(type: RiverAgentType): string {
  if (type === "codex") {
    return "Codex";
  }
  if (type === "claude-code") {
    return "Claude Code";
  }
  return "Generic CLI";
}

function formatInjectedPrompt(message: string, transport: RiverAgentTransport): string {
  const lineBreak = transport === "pty" ? "\r" : "\n";
  return [
    "",
    "[River reviewer correction]",
    message.trim(),
    "[/River reviewer correction]"
  ].join(lineBreak) + lineBreak;
}

function isTerminalStatus(status: RiverAgentSession["status"]): boolean {
  return status === "completed" || status === "failed" || status === "cancelled";
}

function sessionToRegisterInput(session: RiverAgentSession) {
  return {
    id: session.id,
    user: session.user,
    device: session.device,
    repo: session.repo || basename(session.worktree),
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
    lastPrompt: session.lastPrompt,
    changedFiles: session.changedFiles,
    testResult: session.testResult
  };
}

function createStdioProcessHandle(child: ChildProcessWithoutNullStreams): ManagedProcessHandle {
  const events: AgentOutputEvent[] = [];
  const subscribers: Array<(event: AgentOutputEvent) => void> = [];
  const publish = (event: AgentOutputEvent) => {
    events.push(event);
    for (const subscriber of subscribers) {
      subscriber(event);
    }
  };
  child.stdout.on("data", (chunk) =>
    publish({ stream: "stdout", text: chunk.toString("utf8"), timestamp: new Date().toISOString() })
  );
  child.stderr.on("data", (chunk) =>
    publish({ stream: "stderr", text: chunk.toString("utf8"), timestamp: new Date().toISOString() })
  );

  return {
    pid: child.pid,
    transport: "stdio",
    injectionSupported: true,
    canWrite: () => !child.killed && child.stdin.writable,
    write: (data) => child.stdin.write(data),
    kill: () => {
      if (!child.killed && child.exitCode === null) {
        child.kill();
      }
    },
    exitCode: () => child.exitCode,
    onExit: (callback) => child.once("exit", callback),
    onError: (callback) => child.once("error", callback),
    onData: (callback) => {
      for (const event of events) {
        callback(event);
      }
      subscribers.push(callback);
    }
  };
}

function createPtyProcessHandle(ptyProcess: PtyProcess): ManagedProcessHandle {
  let exited = false;
  const events: AgentOutputEvent[] = [];
  const subscribers: Array<(event: AgentOutputEvent) => void> = [];
  const publish = (event: AgentOutputEvent) => {
    events.push(event);
    for (const subscriber of subscribers) {
      subscriber(event);
    }
  };
  const wrapped = (data: string) => publish({ stream: "terminal", text: data, timestamp: new Date().toISOString() });
  if (ptyProcess.onData) {
    ptyProcess.onData(wrapped);
  } else {
    ptyProcess.on?.("data", wrapped);
  }

  return {
    pid: ptyProcess.pid,
    transport: "pty",
    injectionSupported: true,
    canWrite: () => !exited,
    write: (data) => ptyProcess.write(data),
    kill: () => {
      if (!exited) {
        ptyProcess.kill();
      }
    },
    exitCode: () => (exited ? 0 : null),
    onData: (callback) => {
      for (const event of events) {
        callback(event);
      }
      subscribers.push(callback);
    },
    onExit: (callback) => {
      const wrapped = () => {
        exited = true;
        callback();
      };
      if (ptyProcess.onExit) {
        ptyProcess.onExit(wrapped);
        return;
      }
      ptyProcess.on?.("exit", wrapped);
    }
  };
}

function sanitizeOutputEvent(event: AgentOutputEvent): AgentOutputEvent {
  return {
    stream: event.stream,
    text: stripAnsi(event.text).slice(-8000),
    timestamp: event.timestamp
  };
}

function stripAnsi(value: string): string {
  return value.replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, "");
}

async function loadOptionalPtyFactory(injectedFactory?: PtyFactory): Promise<PtyFactory | undefined> {
  if (injectedFactory) {
    return injectedFactory;
  }

  for (const specifier of ["node-pty", "@homebridge/node-pty-prebuilt-multiarch", "node-pty-prebuilt-multiarch"]) {
    try {
      const loaded = await dynamicImport(specifier);
      const factory = normalizePtyFactory(loaded);
      if (factory) {
        return factory;
      }
    } catch {
      // Optional dependency is intentionally best-effort.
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
