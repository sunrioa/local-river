import type { RiverChannel, RiverChannelPolicy, RiverChannelVisibility } from "./schema/channel";

export interface ChannelMarkdownNote {
  path: string;
  content: string;
}

export interface ChannelPolicyDecision {
  allowed: boolean;
  reason?: string;
}

const VALID_VISIBILITIES = new Set<RiverChannelVisibility>(["public-internal", "channel-private", "sensitive", "restricted"]);
const DEFAULT_POLICY: RiverChannelPolicy = {
  allowAgentLaunch: true,
  allowPatternMining: true,
  sensitive: false
};

export function createDefaultChannel(now = new Date().toISOString()): RiverChannel {
  return {
    id: "default",
    name: "default",
    description: "Default public internal River channel.",
    visibility: "public-internal",
    topic: "General River task threads",
    linkedRepos: [],
    members: [],
    policy: DEFAULT_POLICY,
    created: now,
    updated: now
  };
}

export function createChannelMarkdown(channel: RiverChannel): string {
  return [
    "---",
    "type: river-channel",
    `id: ${escapeFrontmatterValue(channel.id)}`,
    `name: ${escapeFrontmatterValue(channel.name)}`,
    `visibility: ${channel.visibility}`,
    `allowAgentLaunch: ${channel.policy.allowAgentLaunch}`,
    `allowPatternMining: ${channel.policy.allowPatternMining}`,
    `sensitive: ${channel.policy.sensitive}`,
    ...(channel.topic ? [`topic: ${escapeFrontmatterValue(channel.topic)}`] : []),
    ...(channel.description ? [`description: ${escapeFrontmatterValue(channel.description)}`] : []),
    ...(channel.linkedRepos.length ? [`linkedRepos: ${escapeFrontmatterValue(channel.linkedRepos.join(", "))}`] : []),
    ...(channel.members.length ? [`members: ${escapeFrontmatterValue(channel.members.join(", "))}`] : []),
    `created: ${escapeFrontmatterValue(channel.created)}`,
    `updated: ${escapeFrontmatterValue(channel.updated)}`,
    "---",
    "",
    `# ${channel.name}`,
    "",
    channel.description ?? "",
    "",
    "## Policy",
    "",
    `- visibility: ${channel.visibility}`,
    `- allowAgentLaunch: ${channel.policy.allowAgentLaunch}`,
    `- allowPatternMining: ${channel.policy.allowPatternMining}`,
    `- sensitive: ${channel.policy.sensitive}`,
    "",
    "## Members",
    "",
    ...(channel.members.length ? channel.members.map((member) => `- ${member}`) : ["- public-internal"])
  ].join("\n");
}

export function parseChannelMarkdown(note: ChannelMarkdownNote): RiverChannel | undefined {
  const frontmatter = extractFrontmatter(note.content);
  if (!frontmatter) {
    return undefined;
  }

  const type = frontmatter.type ?? frontmatter.riverType;
  if (type && type !== "river-channel" && type !== "channel") {
    return undefined;
  }

  const id = normalizeChannelId(frontmatter.id ?? stripMarkdownExtension(note.path.split("/").pop() ?? note.path));
  const now = new Date(0).toISOString();
  const visibility = parseVisibility(frontmatter.visibility);
  const policy = {
    allowAgentLaunch: parseOptionalBoolean(frontmatter.allowAgentLaunch) ?? (visibility !== "sensitive" && !parseOptionalBoolean(frontmatter.sensitive)),
    allowPatternMining: parseOptionalBoolean(frontmatter.allowPatternMining) ?? (visibility !== "sensitive" && !parseOptionalBoolean(frontmatter.sensitive)),
    sensitive: parseOptionalBoolean(frontmatter.sensitive) ?? visibility === "sensitive"
  };

  return {
    id,
    name: frontmatter.name ?? id,
    ...(frontmatter.description ? { description: frontmatter.description } : {}),
    visibility,
    ...(frontmatter.topic ? { topic: frontmatter.topic } : {}),
    linkedRepos: splitList(frontmatter.linkedRepos),
    members: splitList(frontmatter.members),
    policy,
    created: frontmatter.created ?? now,
    updated: frontmatter.updated ?? frontmatter.created ?? now
  };
}

export function parseChannelMarkdownNotes(notes: ChannelMarkdownNote[], riverRoot = "River"): RiverChannel[] {
  const channels = notes
    .filter((note) => isChannelMarkdownPath(note.path, riverRoot))
    .map(parseChannelMarkdown)
    .filter((channel): channel is RiverChannel => !!channel)
    .sort((a, b) => a.name.localeCompare(b.name));

  return channels.length > 0 ? channels : [createDefaultChannel(new Date(0).toISOString())];
}

export function isChannelMarkdownPath(path: string, riverRoot = "River"): boolean {
  const normalized = normalizePath(path);
  return normalized.startsWith(`${normalizePath(riverRoot)}/Channels/`) && normalized.toLowerCase().endsWith(".md");
}

export function findChannel(channels: RiverChannel[], channelId: string | undefined): RiverChannel {
  const normalized = normalizeChannelId(channelId ?? "default");
  return channels.find((channel) => channel.id === normalized) ?? channels.find((channel) => channel.id === "default") ?? createDefaultChannel(new Date(0).toISOString());
}

export function evaluateAgentLaunchPolicy(channel: RiverChannel): ChannelPolicyDecision {
  if (channel.policy.sensitive || channel.visibility === "sensitive") {
    return {
      allowed: false,
      reason: `Channel ${channel.id} is sensitive and cannot launch external agents.`
    };
  }
  if (!channel.policy.allowAgentLaunch) {
    return {
      allowed: false,
      reason: `Channel ${channel.id} does not allow agent launch.`
    };
  }
  return { allowed: true };
}

export function evaluatePatternMiningPolicy(channel: RiverChannel): ChannelPolicyDecision {
  if (channel.policy.sensitive || channel.visibility === "sensitive") {
    return {
      allowed: false,
      reason: `Channel ${channel.id} is sensitive and cannot mine reusable patterns.`
    };
  }
  if (!channel.policy.allowPatternMining) {
    return {
      allowed: false,
      reason: `Channel ${channel.id} does not allow pattern mining.`
    };
  }
  return { allowed: true };
}

function extractFrontmatter(markdown: string): Record<string, string> | undefined {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown);
  if (!match) {
    return undefined;
  }

  const entries: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n|\r/)) {
    const parsed = /^\s*([A-Za-z][\w-]*)\s*:\s*(.*?)\s*$/.exec(line);
    if (parsed) {
      entries[parsed[1]] = unquoteFrontmatterValue(parsed[2]);
    }
  }
  return entries;
}

function parseVisibility(value: string | undefined): RiverChannelVisibility {
  const normalized = value?.trim().toLowerCase();
  return VALID_VISIBILITIES.has(normalized as RiverChannelVisibility) ? (normalized as RiverChannelVisibility) : "public-internal";
}

function parseOptionalBoolean(value: string | undefined): boolean | undefined {
  if (value === undefined) {
    return undefined;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized === "true" || normalized === "yes") {
    return true;
  }
  if (normalized === "false" || normalized === "no") {
    return false;
  }
  return undefined;
}

function splitList(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeChannelId(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "") || "default";
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
}

function stripMarkdownExtension(value: string): string {
  return value.replace(/\.md$/i, "");
}

function escapeFrontmatterValue(value: string): string {
  return /[:\n\r]/.test(value) ? JSON.stringify(value) : value;
}

function unquoteFrontmatterValue(value: string): string {
  const trimmed = value.trim();
  if (!trimmed.startsWith('"')) {
    return trimmed;
  }

  try {
    return JSON.parse(trimmed) as string;
  } catch {
    return trimmed.replace(/^"|"$/g, "");
  }
}
