export type RiverDecisionStatus = "proposed" | "accepted" | "rejected" | "superseded";

export interface RiverDecision {
  id: string;
  status: RiverDecisionStatus;
  topic: string;
  decision: string;
  reason: string;
  sourceThreadId: string;
  created: string;
  updated?: string;
  approvedBy?: string;
  supersedes?: string;
}
