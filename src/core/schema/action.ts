export type RiverActionStatus = "open" | "done" | "cancelled";

export interface RiverAction {
  id: string;
  status: RiverActionStatus;
  text: string;
  sourceThreadId: string;
  created: string;
  updated?: string;
  owner?: string;
  due?: string;
}
