import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NodeManagedBridgeBoundary } from "../src/nodeManagedBridgeBoundary";

const managedBoundaries: NodeManagedBridgeBoundary[] = [];

afterEach(async () => {
  await Promise.all(managedBoundaries.map((boundary) => boundary.stop()));
  managedBoundaries.length = 0;
});

describe("NodeManagedBridgeBoundary", () => {
  it("starts and stops an embedded local Bridge server", async () => {
    const directory = await mkdtemp(join(tmpdir(), "river-desktop-managed-bridge-"));
    const boundary = new NodeManagedBridgeBoundary({
      settings: {
        read: vi.fn(async () => ({ bridgeUrl: "http://127.0.0.1:0" })),
        write: vi.fn(async (settings) => settings)
      },
      configPath: join(directory, "bridge.json"),
      defaultBridgeUrl: "http://127.0.0.1:0"
    });
    managedBoundaries.push(boundary);

    try {
      const started = await boundary.start({ bridgeUrl: "http://127.0.0.1:0" });

      expect(started.running).toBe(true);
      expect(started.port).toBe(0);
      await expect(boundary.getStatus()).resolves.toMatchObject({ available: true, running: true });
      await expect(boundary.stop()).resolves.toMatchObject({ running: false });
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
