import { sendJson, type VercelNodeRequest, type VercelNodeResponse } from "./_http.ts";

export default function handler(
  _req: VercelNodeRequest,
  res: VercelNodeResponse
): void {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  sendJson(res, 200, {
    status: "ok",
    runtime: "vercel-serverless",
    geminiConfigured: Boolean(apiKey && apiKey !== "MY_GEMINI_API_KEY"),
  });
}
