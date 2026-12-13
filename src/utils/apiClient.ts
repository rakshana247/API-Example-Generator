export class ApiClientError extends Error {
  public readonly status: number;
  public readonly contentType: string;

  constructor(message: string, status = 0, contentType = "") {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.contentType = contentType;
  }
}

export async function fetchApiJson<T>(
  url: string,
  init?: RequestInit
): Promise<{ data: T; status: number; ok: boolean }> {
  const response = await fetch(url, init);
  const contentType = response.headers.get("content-type") ?? "";
  const rawText = await response.text();

  const looksLikeHtml =
    contentType.includes("text/html") ||
    /^\s*<!doctype|^\s*<html/i.test(rawText);
  const isJsonContentType = contentType.toLowerCase().includes("application/json");

  if (!isJsonContentType) {
    const trimmed = rawText.trim();
    if (looksLikeHtml) {
      throw new ApiClientError(
        `Server returned an HTML error page (HTTP ${response.status}) instead of JSON for ${url}. Ensure the /api serverless functions are deployed.`,
        response.status,
        contentType
      );
    }
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed) as T;
        return { data: parsed, status: response.status, ok: response.ok };
      } catch {
        // Fall through to structured error
      }
    }
    const preview = trimmed.slice(0, 140) || response.statusText || "Empty response";
    throw new ApiClientError(
      `API endpoint ${url} returned non-JSON response (HTTP ${response.status}${contentType ? `, ${contentType}` : ""}): ${preview}`,
      response.status,
      contentType
    );
  }

  let parsed: T;
  try {
    parsed = JSON.parse(rawText) as T;
  } catch {
    throw new ApiClientError(
      `API endpoint ${url} returned malformed JSON (HTTP ${response.status}).`,
      response.status,
      contentType
    );
  }

  return { data: parsed, status: response.status, ok: response.ok };
}
