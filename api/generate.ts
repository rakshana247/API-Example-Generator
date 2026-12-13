import { generateApiExample } from "../server/generator.ts";
import type { GenerateRequestPayload, HttpMethod } from "../shared/types.ts";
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
    sendJson(res, 405, { error: `Method ${req.method} not allowed. Use POST.` });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: "Request body is not valid JSON." });
    return;
  }

  if (typeof body.openApiJson !== "string") {
    sendJson(res, 400, {
      error: "Request body must include 'openApiJson' string.",
    });
    return;
  }

  try {
    const payload: GenerateRequestPayload = {
      openApiJson: body.openApiJson,
      endpoint: typeof body.endpoint === "string" ? body.endpoint : "",
      method: (typeof body.method === "string"
        ? body.method.toUpperCase()
        : "GET") as HttpMethod,
      userValues: body.userValues as GenerateRequestPayload["userValues"],
      allowDeterministicFallback:
        body.allowDeterministicFallback === undefined
          ? true
          : Boolean(body.allowDeterministicFallback),
      simulateCandidateOverride:
        body.simulateCandidateOverride as GenerateRequestPayload["simulateCandidateOverride"],
    };

    const contract = await generateApiExample(payload);
    sendJson(res, 200, contract);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected server error.";
    sendJson(res, 500, { error: message });
  }
}
