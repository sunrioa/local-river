import type { RiverTurn } from "../../types";

export type RiverThreadStatus = "active" | "waiting" | "blocked" | "closed";

export interface RiverTaskThreadMeta {
  type: "task-thread";
  id: string;
  status: RiverThreadStatus;
  title: string;
  created: string;
  updated: string;
  provider: string;
  model: string;
  owner?: string;
  repo?: string;
  tags?: string[];
}

export interface RiverTaskThreadSections {
  currentGoal: string;
  background: string;
  constraints: string[];
  pinnedContext: string[];
  investigationLog: string[];
  riverTurns: RiverTurn[];
  decisions: string[];
  actions: string[];
  patternCandidates: string[];
  finalSummary: string;
}

export interface RiverTaskThread {
  river: RiverTaskThreadMeta;
  sections: RiverTaskThreadSections;
}
