import { describe, expect, it } from "vitest";
import { PLUGIN_NAME, VIEW_TYPE_RIVER_WORKSPACE } from "../src/constants";

describe("scaffold", () => {
  it("defines stable plugin constants", () => {
    expect(PLUGIN_NAME).toBe("Local River");
    expect(VIEW_TYPE_RIVER_WORKSPACE).toBe("local-river-workspace");
  });
});
