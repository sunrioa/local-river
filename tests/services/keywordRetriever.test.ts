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
});
