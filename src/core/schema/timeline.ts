import type { ContextSource } from "../../types";

export type RiverThreadTimelineEventType =
  | "user-message"
  | "river-response"
  | "agent-output"
  | "agent-correction"
  | "decision"
  | "action"
  | "pattern-candidate"
  | "status-change";

export interface RiverThreadTimelineEventBase {
  id: string;
  type: RiverThreadTimelineEventType;
  timestamp: string;
  actor: string;
  summary?: string;
}

export interface RiverThreadUserMessageEvent extends RiverThreadTimelineEventBase {
  type: "user-message";
  body: string;
}

export interface RiverThreadRiverResponseEvent extends RiverThreadTimelineEventBase {
  type: "river-response";
  body: string;
  providerId?: string;
  model?: string;
  prompt?: string;
  sources?: ContextSource[];
}

export interface RiverThreadAgentOutputEvent extends RiverThreadTimelineEventBase {
  type: "agent-output";
  sessionId: string;
  stream: "stdout" | "stderr" | "terminal" | "river";
  body: string;
}

export interface RiverThreadAgentCorrectionEvent extends RiverThreadTimelineEventBase {
  type: "agent-correction";
  sessionId: string;
  body: string;
  mode?: "comment" | "inject-next-turn" | "pause-for-review" | "stop";
  delivered?: boolean;
}

export interface RiverThreadDecisionEvent extends RiverThreadTimelineEventBase {
  type: "decision";
  topic: string;
  decision: string;
  status: "accepted" | "proposed" | "rejected" | "superseded";
}

export interface RiverThreadActionEvent extends RiverThreadTimelineEventBase {
  type: "action";
  text: string;
  status: "open" | "blocked" | "done";
  owner?: string;
}

export interface RiverThreadPatternCandidateEvent extends RiverThreadTimelineEventBase {
  type: "pattern-candidate";
  title: string;
  evidence: string;
  status: "candidate" | "approved" | "rejected";
}

export interface RiverThreadStatusChangeEvent extends RiverThreadTimelineEventBase {
  type: "status-change";
  from?: string;
  to: string;
}

export type RiverThreadTimelineEvent =
  | RiverThreadUserMessageEvent
  | RiverThreadRiverResponseEvent
  | RiverThreadAgentOutputEvent
  | RiverThreadAgentCorrectionEvent
  | RiverThreadDecisionEvent
  | RiverThreadActionEvent
  | RiverThreadPatternCandidateEvent
  | RiverThreadStatusChangeEvent;

