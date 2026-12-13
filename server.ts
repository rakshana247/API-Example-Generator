import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import type { GenerateRequestPayload, HttpMethod } from "./shared/types.ts";
import { SAMPLE_BOOKSHOP_JSON } from "./shared/sampleOpenApi.ts";
import { generateApiExample } from "./server/generator.ts";
import { OpenApiParseError, parseOpenApiSpec } from "./server/openapiParser.ts";
import { runAcceptanceTests } from "./tests/acceptanceRunner.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function createServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // Health endpoint for Cloud Run & preview checks
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      geminiConfigured: Boolean(
        process.env.GEMINI_API_KEY?.trim() &&
          process.env.GEMINI_API_KEY.trim() !== "MY_GEMINI_API_KEY"
      ),
    });
  });

  // Return sample OpenAPI specification
  app.get("/api/sample-spec", (_req, res) => {
    res.json({ openApiJson: SAMPLE_BOOKSHOP_JSON });
  });

  // Parse OpenAPI JSON into endpoints & metadata
  app.post("/api/parse-spec", (req, res) => {
    const openApiJson =
      typeof req.body?.openApiJson === "string" ? req.body.openApiJson : "";
    try {
      const parsed = parseOpenApiSpec(openApiJson);
      res.json({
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
      res.status(400).json({
        ok: false,
        error: parseErr.message,
        details: parseErr.details,
      });
    }
  });

  // Generate and validate an HTTP request example using Gemini + AJV
  app.post("/api/generate", async (req, res) => {
    try {
      const body = req.body as Partial<GenerateRequestPayload>;
      if (typeof body?.openApiJson !== "string") {
        res.status(400).json({
          error: "Request body must include 'openApiJson' string.",
        });
        return;
      }

      const payload: GenerateRequestPayload = {
        openApiJson: body.openApiJson,
        endpoint: typeof body.endpoint === "string" ? body.endpoint : "",
        method: (typeof body.method === "string"
          ? body.method.toUpperCase()
          : "GET") as HttpMethod,
        userValues: body.userValues,
        allowDeterministicFallback:
          body.allowDeterministicFallback === undefined
            ? true
            : Boolean(body.allowDeterministicFallback),
        simulateCandidateOverride: body.simulateCandidateOverride,
      };

      const contract = await generateApiExample(payload);
      res.json(contract);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unexpected server error.";
      res.status(500).json({ error: message });
    }
  });

  // Execute the 5 mandatory acceptance tests dynamically
  app.post("/api/run-tests", async (_req, res) => {
    try {
      const results = await runAcceptanceTests();
      const passedCount = results.filter((r) => r.passed).length;
      res.json({
        total: results.length,
        passed: passedCount,
        failed: results.length - passedCount,
        results,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to run acceptance tests.";
      res.status(500).json({ error: message });
    }
  });

  // Serve Vite dev middleware in development or static dist/ in production
  const isProd = process.env.NODE_ENV === "production";
  const distPath = path.resolve(__dirname, "dist");

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  return app;
}

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  const PORT = Number(process.env.PORT) || 3000;
  createServer().then((app) => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`API Example Generator listening on http://0.0.0.0:${PORT}`);
    });
  });
}
