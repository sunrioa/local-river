export type RiverChannelVisibility = "public-internal" | "channel-private" | "sensitive" | "restricted";

export interface RiverChannelPolicy {
  allowAgentLaunch: boolean;
  allowPatternMining: boolean;
  sensitive: boolean;
}

export interface RiverChannel {
  id: string;
  name: string;
  description?: string;
  visibility: RiverChannelVisibility;
  topic?: string;
  linkedRepos: string[];
  members: string[];
  policy: RiverChannelPolicy;
  created: string;
  updated: string;
}

