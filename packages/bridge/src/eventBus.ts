import type { RiverAgentSession } from "../../../src/core/schema/agentSession";
import type { RiverThreadTimelineEvent } from "../../../src/core/schema/timeline";
import type { AgentOutputEvent, AgentRuntimeSnapshot } from "./agentProcessManager";

export type BridgeEventType =
  | "bridge-status"
  | "agent-session-registered"
  | "agent-session-launched"
  | "agent-session-output"
  | "agent-session-correction"
  | "agent-session-exit"
  | "agent-runtime-snapshot"
  | "thread-timeline-appended";

export interface BridgeEventPayloadMap {
  "bridge-status": { ok: true };
  "agent-session-registered": { session: RiverAgentSession };
  "agent-session-launched": { session: RiverAgentSession };
  "agent-session-output": { sessionId: string; event: AgentOutputEvent };
  "agent-session-correction": { sessionId: string; delivered: boolean };
  "agent-session-exit": { sessionId: string; status: RiverAgentSession["status"] };
  "agent-runtime-snapshot": { snapshot: AgentRuntimeSnapshot };
  "thread-timeline-appended": { threadId: string; event: RiverThreadTimelineEvent };
}

export interface BridgeEvent<TType extends BridgeEventType = BridgeEventType> {
  id: number;
  type: TType;
  timestamp: string;
  payload: BridgeEventPayloadMap[TType];
}

export type BridgeEventListener = (event: BridgeEvent) => void;

export class BridgeEventBus {
  private nextId = 1;
  private readonly listeners = new Set<BridgeEventListener>();
  private readonly history: BridgeEvent[] = [];

  publish<TType extends BridgeEventType>(type: TType, payload: BridgeEventPayloadMap[TType]): BridgeEvent<TType> {
    const event: BridgeEvent<TType> = {
      id: this.nextId,
      type,
      timestamp: new Date().toISOString(),
      payload
    };
    this.nextId += 1;
    this.history.push(event as BridgeEvent);
    this.history.splice(0, Math.max(0, this.history.length - 200));
    for (const listener of this.listeners) {
      listener(event as BridgeEvent);
    }
    return event;
  }

  subscribe(listener: BridgeEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  listSince(lastEventId: number): BridgeEvent[] {
    return this.history.filter((event) => event.id > lastEventId);
  }
}
