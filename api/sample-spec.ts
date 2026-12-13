import { SAMPLE_BOOKSHOP_JSON } from "../shared/sampleOpenApi.ts";
import { sendJson, type VercelNodeRequest, type VercelNodeResponse } from "./_http.ts";

export default function handler(
  _req: VercelNodeRequest,
  res: VercelNodeResponse
): void {
  sendJson(res, 200, { openApiJson: SAMPLE_BOOKSHOP_JSON });
}
