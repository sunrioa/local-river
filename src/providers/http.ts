import { requestUrl } from "obsidian";

export async function postJson<T>(url: string, headers: Record<string, string>, body: unknown): Promise<T> {
  const response = await requestUrl({
    url,
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers
    },
    body: JSON.stringify(body)
  });

  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Provider request failed with status ${response.status}`);
  }

  return response.json as T;
}
