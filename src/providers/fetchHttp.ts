import { createProviderHttpClient, type ProviderHttpClient, type ProviderHttpResponse } from "./http";

export interface FetchLikeResponse {
  status: number;
  text(): Promise<string>;
}

export type FetchLike = (
  url: string,
  init: {
    method: "POST";
    headers: Record<string, string>;
    body: string;
  }
) => Promise<FetchLikeResponse>;

export function createFetchHttpClient(fetchImpl: FetchLike = getGlobalFetch()): ProviderHttpClient {
  return createProviderHttpClient({
    async postJson(url: string, headers: Record<string, string>, body: unknown): Promise<ProviderHttpResponse> {
      const response = await fetchImpl(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body)
      });
      const text = await response.text();

      return {
        status: response.status,
        text,
        json: parseJsonText(text)
      };
    }
  });
}

function parseJsonText(text: string): unknown {
  if (!text.trim()) {
    return undefined;
  }

  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function getGlobalFetch(): FetchLike {
  if (typeof globalThis.fetch !== "function") {
    throw new Error("fetch is not available in this runtime");
  }

  return globalThis.fetch as FetchLike;
}
