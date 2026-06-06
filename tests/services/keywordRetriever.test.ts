import { describe, expect, it } from "vitest";
import { keywordSearch } from "../../src/services/keywordRetriever";

describe("keywordSearch", () => {
  it("scores title, tag, wikilink, and body matches while excluding private paths", () => {
    const results = keywordSearch(
      [
        { path: "A.md", title: "API latency", content: "---\ntags:\n  - river\n---\nBody with [[service-a]] details" },
        { path: "Private/B.md", title: "Secret", content: "API latency" },
        { path: "C.md", title: "Other", content: "unrelated" }
      ],
      "API service-a river",
      ["Private"],
      5
    );

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      path: "A.md",
      title: "API latency",
      excerpt: "  - river"
    });
    expect(results[0].score).toBeGreaterThan(0);
    expect(results.some((result) => result.path === "Private/B.md")).toBe(false);
  });

  it("returns only the requested number of results ordered by score then path", () => {
    const results = keywordSearch(
      [
        { path: "Z.md", title: "Other", content: "river" },
        { path: "A.md", title: "Other", content: "river" },
        { path: "Top.md", title: "River", content: "river" }
      ],
      "river",
      [],
      2
    );

    expect(results.map((result) => result.path)).toEqual(["Top.md", "A.md"]);
  });

  it("returns no results for blank queries", () => {
    const results = keywordSearch([{ path: "A.md", title: "API", content: "latency" }], "  \n\t  ", [], 5);

    expect(results).toEqual([]);
  });

  it("does not exclude similarly prefixed sibling paths", () => {
    const results = keywordSearch(
      [
        { path: "Private/A.md", title: "API", content: "" },
        { path: "PrivateNotes/B.md", title: "API", content: "" }
      ],
      "api",
      ["Private"],
      5
    );

    expect(results.map((result) => result.path)).toEqual(["PrivateNotes/B.md"]);
  });

  it("uses the first non-empty line as an excerpt when no body line matches", () => {
    const results = keywordSearch(
      [{ path: "Docs/API.md", title: "API", content: "\nOverview line\nBody line" }],
      "api",
      [],
      5
    );

    expect(results[0].excerpt).toBe("Overview line");
  });

  it("normalizes punctuation, wikilink wrappers, and duplicate query terms", () => {
    const results = keywordSearch(
      [
        { path: "A.md", title: "API", content: "Body with service-a details" },
        { path: "B.md", title: "API", content: "No matching service details" }
      ],
      "api, [[service-a]] api",
      [],
      5
    );

    expect(results.map((result) => result.path)).toEqual(["A.md", "B.md"]);
    expect(results.map((result) => result.score)).toEqual(
      keywordSearch(
        [
          { path: "A.md", title: "API", content: "Body with service-a details" },
          { path: "B.md", title: "API", content: "No matching service details" }
        ],
        "api [[service-a]]",
        [],
        5
      ).map((result) => result.score)
    );
    expect(results[0].score).toBeGreaterThan(results[1].score);
  });

  it("excludes paths case-insensitively after Unicode normalization", () => {
    const results = keywordSearch(
      [
        { path: "Private/A.md", title: "API", content: "" },
        { path: "Caf\u00e9/C.md", title: "API", content: "" },
        { path: "Public/B.md", title: "API", content: "" }
      ],
      "api",
      ["private", "Cafe\u0301"],
      5
    );

    expect(results.map((result) => result.path)).toEqual(["Public/B.md"]);
  });

  it("ranks broad multi-term matches above single title-only matches", () => {
    const results = keywordSearch(
      [
        { path: "A.md", title: "API", content: "" },
        { path: "B.md", title: "Operations", content: "api service-a river latency" }
      ],
      "api service-a river latency",
      [],
      5
    );

    expect(results.map((result) => result.path)).toEqual(["B.md", "A.md"]);
  });

  it("ranks two-term body matches above earlier-path single title hits", () => {
    const results = keywordSearch(
      [
        { path: "A.md", title: "API", content: "" },
        { path: "B.md", title: "Operations", content: "api latency" }
      ],
      "api latency",
      [],
      5
    );

    expect(results.map((result) => result.path)).toEqual(["B.md", "A.md"]);
  });

  it("truncates excerpts without splitting surrogate pairs", () => {
    const results = keywordSearch(
      [
        {
          path: "Emoji.md",
          title: "emoji",
          content: `${"a".repeat(219)}😀 trailing`
        }
      ],
      "emoji",
      [],
      5
    );

    expect(results[0].excerpt).toBe(`${"a".repeat(219)}😀`);
    expect(results[0].excerpt).not.toContain("\uFFFD");
    expect(Array.from(results[0].excerpt)).toHaveLength(220);
  });
});
