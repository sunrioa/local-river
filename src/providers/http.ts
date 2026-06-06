import { requestUrl } from "obsidian";

const MAX_ERROR_DETAIL_LENGTH = 160;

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
    const detail = summarizeError(response.json, response.text, headers);
    throw new Error(`Provider request failed with status ${response.status}${detail ? `: ${detail}` : ""}`);
  }

  return response.json as T;
}

function summarizeError(json: unknown, text: string, headers: Record<string, string>): string {
  const jsonMessage = extractJsonErrorMessage(json);
  const rawDetail = jsonMessage || text;
  if (!rawDetail) {
    return "";
  }

  const sanitized = sanitizeSecrets(rawDetail, headers).replace(/\s+/g, " ").trim();
  if (sanitized.length <= MAX_ERROR_DETAIL_LENGTH) {
    return sanitized;
  }

  return `${sanitized.slice(0, MAX_ERROR_DETAIL_LENGTH - 1)}…`;
}

function extractJsonErrorMessage(json: unknown): string {
  if (!json || typeof json !== "object") {
    return "";
  }

  const error = (json as { error?: unknown }).error;
  if (error && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") {
      return message;
    }
  }

  const message = (json as { message?: unknown }).message;
  return typeof message === "string" ? message : "";
}

function sanitizeSecrets(value: string, headers: Record<string, string>): string {
  const secrets = Object.entries(headers)
    .filter(([name]) => /authorization|api-key|x-goog-api-key|x-api-key/i.test(name))
    .flatMap(([, headerValue]) => [headerValue, headerValue.replace(/^Bearer\s+/i, "")])
    .filter((secret) => secret.length > 0);

  return secrets.reduce((result, secret) => result.split(secret).join("[redacted]"), value);
}
