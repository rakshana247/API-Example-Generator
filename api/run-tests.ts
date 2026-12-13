import { runAcceptanceTests } from "../tests/acceptanceRunner.ts";
import {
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

  try {
    const results = await runAcceptanceTests();
    const passedCount = results.filter((r) => r.passed).length;
    sendJson(res, 200, {
      total: results.length,
      passed: passedCount,
      failed: results.length - passedCount,
      results,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to run acceptance tests.";
    sendJson(res, 500, { error: message });
  }
}
