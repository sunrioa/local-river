import { describe, expect, it } from "vitest";
import {
  createChannelMarkdown,
  createDefaultChannel,
  evaluateAgentLaunchPolicy,
  evaluatePatternMiningPolicy,
  parseChannelMarkdownNotes
} from "../../src/core/channels";

describe("River channels", () => {
  it("roundtrips channel Markdown and policy metadata", () => {
    const markdown = createChannelMarkdown({
      ...createDefaultChannel("2026-06-08T00:00:00.000Z"),
      id: "infra-debug",
      name: "Infra Debug",
      visibility: "restricted",
      linkedRepos: ["repo-a"],
      members: ["elaina"],
      policy: {
        allowAgentLaunch: false,
        allowPatternMining: true,
        sensitive: false
      }
    });

    const channels = parseChannelMarkdownNotes([{ path: "River/Channels/infra-debug.md", content: markdown }]);

    expect(channels[0]).toMatchObject({
      id: "infra-debug",
      name: "Infra Debug",
      visibility: "restricted",
      linkedRepos: ["repo-a"],
      members: ["elaina"],
      policy: { allowAgentLaunch: false, allowPatternMining: true, sensitive: false }
    });
    expect(evaluateAgentLaunchPolicy(channels[0]).allowed).toBe(false);
    expect(evaluatePatternMiningPolicy(channels[0]).allowed).toBe(true);
  });

  it("blocks agent launch and pattern mining for sensitive channels by default", () => {
    const channels = parseChannelMarkdownNotes([
      {
        path: "River/Channels/security.md",
        content: ["---", "type: river-channel", "id: security", "name: Security", "visibility: sensitive", "---", "", "# Security"].join("\n")
      }
    ]);

    expect(evaluateAgentLaunchPolicy(channels[0])).toMatchObject({ allowed: false });
    expect(evaluatePatternMiningPolicy(channels[0])).toMatchObject({ allowed: false });
  });
});
