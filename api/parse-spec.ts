import { OpenApiParseError, parseOpenApiSpec } from "../server/openapiParser.ts";
import {
  readJsonBody,
  sendJson,
  type VercelNodeRequest,
  type VercelNodeResponse,
} from "./_http.ts";

export default async function handler(
  req: VercelNodeRequest,
  res: VercelNodeResponse
): Promise<void> {
  if (req.method && req.method !== "POST") {
    sendJson(res, 405, {
      ok: false,
      error: `Method ${req.method} not allowed. Use POST.`,
    });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, {
      ok: false,
      error: "Request body is not valid JSON.",
    });
    return;
  }

  const openApiJson =
    typeof body.openApiJson === "string" ? body.openApiJson : "";

  try {
    const parsed = parseOpenApiSpec(openApiJson);
    sendJson(res, 200, {
      ok: true,
      spec: {
        title: parsed.title,
        version: parsed.version,
        openapiVersion: parsed.openapiVersion,
        baseUrl: parsed.baseUrl,
        endpoints: parsed.endpoints,
        warnings: parsed.warnings,
      },
    });
  } catch (err) {
    const parseErr =
      err instanceof OpenApiParseError
        ? err
        : new OpenApiParseError("Failed to parse OpenAPI JSON.");
    sendJson(res, 400, {
      ok: false,
      error: parseErr.message,
      details: parseErr.details,
    });
  }
}
