export type RiverMemoryScope = "global" | "project" | "repo" | "thread";

export interface RiverMemoryFact {
  id: string;
  text: string;
  source: string;
  updated: string;
  confidence?: "low" | "medium" | "high";
}

export interface RiverMemoryDocument {
  id: string;
  scope: RiverMemoryScope;
  facts: RiverMemoryFact[];
  maxCharacters: number;
}
