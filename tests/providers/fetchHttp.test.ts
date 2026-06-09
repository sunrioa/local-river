import { describe, expect, it, vi } from "vitest";
import { createFetchHttpClient } from "../../src/providers/fetchHttp";

describe("createFetchHttpClient", () => {
  it("posts JSON through fetch and parses JSON text responses", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      status: 200,
      text: async () => JSON.stringify({ ok: true })
    });
    const client = createFetchHttpClient(fetchImpl);

    const response = await client.postJson<{ ok: boolean }>("https://api.example.test/chat", { Authorization: "Bearer token" }, { hello: "world" });

    expect(response).toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledWith("https://api.example.test/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer token"
      },
      body: JSON.stringify({ hello: "world" })
    });
  });

  it("throws bounded sanitized diagnostics for failed fetch responses", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      status: 401,
      text: async () => JSON.stringify({ error: { message: "bad token secret-token" } })
    });
    const client = createFetchHttpClient(fetchImpl);

    await expect(client.postJson("https://api.example.test/chat", { Authorization: "Bearer secret-token" }, {})).rejects.toThrow(
      "Provider request failed with status 401: bad token [redacted]"
    );
  });
});
