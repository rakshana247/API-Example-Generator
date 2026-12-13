import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import type {
  GeneratedExample,
  GenerateRequestPayload,
  HttpMethod,
  OutputContract,
  ParsedEndpoint,
  ParsedOpenApiSpec,
  ValidationIssue,
} from "../shared/types.ts";
import {
  detectPromptInjectionSignals,
  OpenApiParseError,
  parseOpenApiSpec,
} from "./openapiParser.ts";
import {
  buildGenerationPrompt,
  GEMINI_RESPONSE_SCHEMA,
  PROMPT_VERSION,
  TRUSTED_SYSTEM_INSTRUCTIONS,
} from "./prompts/apiExamplePrompt.ts";
import {
  validateExampleAgainstEndpoint,
  validateOutputContract,
} from "./validator.ts";

const GEMINI_MODEL = "gemini-4-hydrogen";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function buildResolvedUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams: Record<string, string | number | boolean>,
  queryParams: Record<string, string | number | boolean | Array<string | number>>
): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  let resolvedPath = pathTemplate;
  for (const [key, val] of Object.entries(pathParams)) {
    resolvedPath = resolvedPath.replace(
      new RegExp(`\\{${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\}`, "g"),
      encodeURIComponent(String(val))
    );
  }
  const search = new URLSearchParams();
  for (const [key, val] of Object.entries(queryParams)) {
    if (Array.isArray(val)) {
      for (const item of val) {
        search.append(key, String(item));
      }
    } else if (val !== undefined && val !== null) {
      search.set(key, String(val));
    }
  }
  const qs = search.toString();
  return `${cleanBase}${resolvedPath}${qs ? `?${qs}` : ""}`;
}

function synthesizeFromSchema(
  schema: Record<string, unknown>,
  fieldName = "value"
): unknown {
  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    return schema.enum[0];
  }
  if (schema.default !== undefined) {
    return schema.default;
  }
  const schemaType = schema.type;
  if (schemaType === "object" || isPlainObject(schema.properties)) {
    const obj: Record<string, unknown> = {};
    const props = isPlainObject(schema.properties) ? schema.properties : {};
    for (const [key, propSchema] of Object.entries(props)) {
      if (isPlainObject(propSchema)) {
        obj[key] = synthesizeFromSchema(propSchema, key);
      }
    }
    return obj;
  }
  if (schemaType === "array") {
    const itemSchema = isPlainObject(schema.items)
      ? schema.items
      : { type: "string" };
    const minItems =
      typeof schema.minItems === "number" && schema.minItems > 0
        ? schema.minItems
        : 1;
    return Array.from({ length: minItems }, () =>
      synthesizeFromSchema(itemSchema, fieldName)
    );
  }
  if (schemaType === "integer") {
    const min = typeof schema.minimum === "number" ? schema.minimum : 1;
    return Math.ceil(min);
  }
  if (schemaType === "number") {
    const min = typeof schema.minimum === "number" ? schema.minimum : 1.0;
    return min;
  }
  if (schemaType === "boolean") {
    return true;
  }

  // String heuristics
  const format = typeof schema.format === "string" ? schema.format : "";
  if (format === "email") return "reader@northwind-books.example.com";
  if (format === "uuid") return "7c9e6679-7425-40de-944b-e07fc1f90ae7";
  if (format === "date-time") return "2026-05-14T10:30:00Z";
  if (format === "date") return "2026-05-14";
  if (format === "uri" || format === "url")
    return "https://northwind-books.example.com/item";
  if (typeof schema.pattern === "string" && schema.pattern.includes("bk-")) {
    return "bk-9780143127741";
  }
  const lower = fieldName.toLowerCase();
  if (lower.includes("email")) return "customer@northwind-books.example.com";
  if (lower.includes("bookid")) return "bk-9780143127741";
  if (lower.includes("orderid")) return "ord-2026-1042";
  if (lower.includes("street")) return "742 Evergreen Terrace";
  if (lower.includes("city")) return "Portland";
  if (lower.includes("postal")) return "97205";
  if (lower.includes("token")) return "conf-tok-99481a";

  const minLen = typeof schema.minLength === "number" ? schema.minLength : 4;
  const base = `sample-${fieldName}`;
  return base.length >= minLen ? base : base.padEnd(minLen, "0");
}

function generateDeterministicFallback(
  spec: ParsedOpenApiSpec,
  endpoint: ParsedEndpoint,
  userValues?: GenerateRequestPayload["userValues"]
): { example: GeneratedExample; uncertainty: string[] } {
  const pathParams: Record<string, string | number | boolean> = {};
  const queryParams: Record<
    string,
    string | number | boolean | Array<string | number>
  > = {};
  const headers: Record<string, string> = {};

  for (const param of endpoint.parameters) {
    if (param.in === "path") {
      const provided = userValues?.path_params?.[param.name];
      pathParams[param.name] = (
        provided !== undefined
          ? provided
          : synthesizeFromSchema(param.schema, param.name)
      ) as string | number | boolean;
    } else if (param.in === "query") {
      const provided = userValues?.query_params?.[param.name];
      if (provided !== undefined) {
        queryParams[param.name] = provided as
          | string
          | number
          | boolean
          | Array<string | number>;
      } else {
        queryParams[param.name] = synthesizeFromSchema(
          param.schema,
          param.name
        ) as string | number | boolean;
      }
    } else if (param.in === "header") {
      const provided = userValues?.headers?.[param.name];
      headers[param.name] = String(
        provided !== undefined
          ? provided
          : synthesizeFromSchema(param.schema, param.name)
      );
    }
  }

  let requestBody: unknown = null;
  if (endpoint.requestBodySchema) {
    headers["Content-Type"] = endpoint.contentType ?? "application/json";
    requestBody =
      userValues?.request_body !== undefined
        ? userValues.request_body
        : synthesizeFromSchema(endpoint.requestBodySchema, "body");
  }

  return {
    example: {
      method: endpoint.method,
      endpoint_template: endpoint.path,
      url: buildResolvedUrl(spec.baseUrl, endpoint.path, pathParams, queryParams),
      path_params: pathParams,
      query_params: queryParams,
      headers,
      request_body: requestBody,
      notes:
        "Generated via deterministic schema fallback (not AI-synthesized).",
    },
    uncertainty: [
      "Deterministic schema fallback was used instead of Gemini generation; text values are mechanical placeholders.",
    ],
  };
}

interface RawGeminiPayload {
  method?: string;
  url?: string;
  path_params_entries?: Array<{ name?: string; value_json?: string }>;
  query_params_entries?: Array<{ name?: string; value_json?: string }>;
  headers_entries?: Array<{ name?: string; value?: string }>;
  request_body_json?: string;
  uncertainty?: string[];
  notes?: string;
}

function parseJsonValueSafe(raw: string | undefined): unknown {
  if (raw === undefined) return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    return JSON.parse(trimmed);
  } catch {
    return trimmed;
  }
}

function summarizeGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
    return "Gemini API quota exceeded (429 RESOURCE_EXHAUSTED)";
  }
  if (raw.includes("403") || raw.includes("PERMISSION_DENIED")) {
    return "Gemini API permission denied (403)";
  }
  if (raw.includes("400") || raw.includes("API_KEY_INVALID")) {
    return "Gemini API key invalid or bad request (400)";
  }
  if (raw.includes("timed out")) {
    return raw;
  }
  return raw.length > 180 ? `${raw.slice(0, 180)}...` : raw;
}

function isNonRetryableGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("403") ||
    msg.includes("PERMISSION_DENIED") ||
    msg.includes("400") ||
    msg.includes("API_KEY_INVALID") ||
    msg.includes("404") ||
    msg.includes("NOT_FOUND")
  );
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  userPrompt: string
): Promise<RawGeminiPayload> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await Promise.race([
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: userPrompt,
          config: {
            systemInstruction: TRUSTED_SYSTEM_INSTRUCTIONS,
            responseMimeType: "application/json",
            responseSchema: GEMINI_RESPONSE_SCHEMA,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            seed: 42,
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error("Gemini API request timed out after 7.5s.")),
            7500
          )
        ),
      ]);
      const text = (response.text ?? "").trim();
      if (!text) {
        throw new Error("Gemini returned an empty response body.");
      }
      return JSON.parse(text) as RawGeminiPayload;
    } catch (err) {
      lastError = err;
      if (isNonRetryableGeminiError(err) || String(err).includes("timed out")) {
        break;
      }
      if (attempt < 1) {
        await new Promise((r) => setTimeout(r, 300));
      }
    }
  }
  throw new Error(summarizeGeminiError(lastError));
}

function finalizeContract(contract: OutputContract): OutputContract {
  const contractErrors = validateOutputContract(contract);
  if (contractErrors.length > 0) {
    contract.validation.errors.push(...contractErrors);
    contract.validation.valid = false;
  }
  return contract;
}

/**
 * Inspects schema structure for incomplete definitions (e.g. `required` keys
 * that have no corresponding entry in `properties`) so incomplete schemas are
 * surfaced as validation errors / uncertainty.
 */
function inspectEndpointCompleteness(
  endpoint: ParsedEndpoint
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (endpoint.requestBodySchema) {
    const checkObject = (node: Record<string, unknown>, prefix: string) => {
      const req = Array.isArray(node.required) ? node.required : [];
      const props = isPlainObject(node.properties) ? node.properties : {};
      for (const r of req) {
        if (typeof r === "string" && !(r in props)) {
          issues.push({
            field: `${prefix}.${r}`,
            category: "missing_required",
            message: `Schema marks '${r}' as required, but its property definition is missing from '${prefix}'.`,
          });
        }
      }
      for (const [k, v] of Object.entries(props)) {
        if (isPlainObject(v)) {
          checkObject(v, `${prefix}.${k}`);
        }
      }
    };
    checkObject(endpoint.requestBodySchema, "request_body_schema");
  }
  return issues;
}

export async function generateApiExample(
  payload: GenerateRequestPayload
): Promise<OutputContract> {
  const configuredApiKey = process.env.GEMINI_API_KEY?.trim();

  // 1. Parse and validate OpenAPI JSON
  let parsedSpec: ParsedOpenApiSpec;
  try {
    parsedSpec = parseOpenApiSpec(payload.openApiJson);
  } catch (err) {
    const parseErr =
      err instanceof OpenApiParseError
        ? err
        : new OpenApiParseError("Failed to parse OpenAPI JSON.");
    return finalizeContract({
      contract_version: "1.0.0",
      prompt_version: PROMPT_VERSION,
      source: {
        title: "Invalid Specification",
        openapi_version: "unknown",
        base_url: "",
        endpoint: payload.endpoint || "",
        method: payload.method || "",
        generation_mode: "rejected",
      },
      examples: [],
      validation: {
        valid: false,
        missing_required_fields: [],
        incorrect_data_types: [],
        errors: [
          {
            field: "openapi_json",
            category: "structure_error",
            message: `${parseErr.message}${parseErr.details ? ` (${parseErr.details})` : ""}`,
          },
        ],
        warnings: [],
      },
      uncertainty: [
        "OpenAPI JSON could not be parsed; generation was safely aborted.",
      ],
    });
  }

  // 2. Locate selected endpoint + method
  const targetMethod = (payload.method || "").toUpperCase() as HttpMethod;
  const endpoint = parsedSpec.endpoints.find(
    (ep) => ep.path === payload.endpoint && ep.method === targetMethod
  );

  if (!endpoint) {
    return finalizeContract({
      contract_version: "1.0.0",
      prompt_version: PROMPT_VERSION,
      source: {
        title: parsedSpec.title,
        openapi_version: parsedSpec.openapiVersion,
        base_url: parsedSpec.baseUrl,
        endpoint: payload.endpoint || "",
        method: targetMethod || "",
        generation_mode: "rejected",
      },
      examples: [],
      validation: {
        valid: false,
        missing_required_fields: [],
        incorrect_data_types: [],
        errors: [
          {
            field: "endpoint",
            category: "endpoint_error",
            message: `Operation '${targetMethod} ${payload.endpoint}' was not found in the OpenAPI specification.`,
          },
        ],
        warnings: parsedSpec.warnings.map((w) => ({
          field: "openapi_spec",
          category: "warning",
          message: w,
        })),
      },
      uncertainty: [
        `Requested operation '${targetMethod} ${payload.endpoint}' does not exist in specification paths.`,
      ],
    });
  }

  const uncertainty: string[] = [...endpoint.unsupportedFeatures];
  const specWarnings: ValidationIssue[] = parsedSpec.warnings.map((w) => ({
    field: "openapi_spec",
    category: "warning",
    message: w,
  }));

  // 3. Detect instruction-injection patterns in untrusted input (advisory only)
  const injectionSignals = detectPromptInjectionSignals(
    `${payload.openApiJson}\n${JSON.stringify(payload.userValues ?? {})}`
  );
  if (injectionSignals.length > 0) {
    const msg = `Untrusted input contained instruction-like text (${injectionSignals.join("; ")}); isolated inside untrusted data delimiters and not executed.`;
    uncertainty.push(msg);
    specWarnings.push({
      field: "security_isolation",
      category: "warning",
      message: msg,
    });
  }

  // 4. Generate candidate example (override, Gemini, or deterministic fallback)
  let candidateExample: GeneratedExample;
  let generationMode: "gemini" | "deterministic_fallback" = "gemini";
  let modelUsed: string | undefined = GEMINI_MODEL;
  let fallbackReason: string | undefined;

  if (payload.simulateCandidateOverride) {
    const ov = payload.simulateCandidateOverride;
    const pParams = (ov.path_params ?? {}) as Record<
      string,
      string | number | boolean
    >;
    const qParams = (ov.query_params ?? {}) as Record<
      string,
      string | number | boolean | Array<string | number>
    >;
    candidateExample = {
      method: (ov.method ?? endpoint.method) as HttpMethod,
      endpoint_template: endpoint.path,
      url:
        ov.url ??
        buildResolvedUrl(parsedSpec.baseUrl, endpoint.path, pParams, qParams),
      path_params: pParams,
      query_params: qParams,
      headers: (ov.headers ?? {}) as Record<string, string>,
      request_body:
        ov.request_body !== undefined ? ov.request_body : null,
      notes: ov.notes ?? "Validated user-supplied candidate payload.",
    };
    generationMode = "deterministic_fallback";
    modelUsed = undefined;
    fallbackReason = "Direct candidate validation";
  } else {
    const ai = getGeminiClient();
    if (!ai) {
      if (!payload.allowDeterministicFallback) {
        return finalizeContract({
          contract_version: "1.0.0",
          prompt_version: PROMPT_VERSION,
          source: {
            title: parsedSpec.title,
            openapi_version: parsedSpec.openapiVersion,
            base_url: parsedSpec.baseUrl,
            endpoint: endpoint.path,
            method: endpoint.method,
            generation_mode: "rejected",
          },
          examples: [],
          validation: {
            valid: false,
            missing_required_fields: [],
            incorrect_data_types: [],
            errors: [
              {
                field: "gemini_api",
                category: "contract_error",
                message:
                  "GEMINI_API_KEY is not configured on the server. Configure it in Settings > Secrets, or enable Deterministic Schema Fallback.",
              },
            ],
            warnings: specWarnings,
          },
          uncertainty: [
            ...uncertainty,
            "Gemini generation unavailable without server GEMINI_API_KEY.",
          ],
        });
      }
      const fb = generateDeterministicFallback(
        parsedSpec,
        endpoint,
        payload.userValues
      );
      candidateExample = fb.example;
      uncertainty.push(...fb.uncertainty);
      generationMode = "deterministic_fallback";
      modelUsed = undefined;
      fallbackReason = "GEMINI_API_KEY not configured";
    } else {
      try {
        const prompt = buildGenerationPrompt({
          title: parsedSpec.title,
          baseUrl: parsedSpec.baseUrl,
          endpoint,
          userValues: payload.userValues,
        });
        const raw = await callGeminiWithRetry(ai, prompt);

        const pathParams: Record<string, string | number | boolean> = {};
        for (const item of raw.path_params_entries ?? []) {
          if (item.name) {
            pathParams[item.name] = parseJsonValueSafe(item.value_json) as
              | string
              | number
              | boolean;
          }
        }

        const queryParams: Record<
          string,
          string | number | boolean | Array<string | number>
        > = {};
        for (const item of raw.query_params_entries ?? []) {
          if (item.name) {
            queryParams[item.name] = parseJsonValueSafe(item.value_json) as
              | string
              | number
              | boolean
              | Array<string | number>;
          }
        }

        const headers: Record<string, string> = {};
        for (const item of raw.headers_entries ?? []) {
          if (item.name && item.value !== undefined) {
            headers[item.name] = String(item.value);
          }
        }

        let requestBody: unknown = null;
        if (raw.request_body_json && raw.request_body_json.trim() !== "") {
          try {
            requestBody = JSON.parse(raw.request_body_json);
          } catch {
            requestBody = raw.request_body_json;
          }
        }

        if (Array.isArray(raw.uncertainty)) {
          for (const item of raw.uncertainty) {
            if (typeof item === "string" && item.trim()) {
              uncertainty.push(item.trim());
            }
          }
        }

        candidateExample = {
          method: (raw.method?.toUpperCase() || endpoint.method) as HttpMethod,
          endpoint_template: endpoint.path,
          url: buildResolvedUrl(
            parsedSpec.baseUrl,
            endpoint.path,
            pathParams,
            queryParams
          ),
          path_params: pathParams,
          query_params: queryParams,
          headers,
          request_body: requestBody,
          notes: raw.notes,
        };
      } catch (err) {
        const errMsg =
          err instanceof Error ? err.message : "Unknown Gemini API failure";
        if (!payload.allowDeterministicFallback) {
          return finalizeContract({
            contract_version: "1.0.0",
            prompt_version: PROMPT_VERSION,
            source: {
              title: parsedSpec.title,
              openapi_version: parsedSpec.openapiVersion,
              base_url: parsedSpec.baseUrl,
              endpoint: endpoint.path,
              method: endpoint.method,
              generation_mode: "rejected",
              model: GEMINI_MODEL,
            },
            examples: [],
            validation: {
              valid: false,
              missing_required_fields: [],
              incorrect_data_types: [],
              errors: [
                {
                  field: "gemini_api",
                  category: "contract_error",
                  message: `Gemini API call failed: ${errMsg}`,
                },
              ],
              warnings: specWarnings,
            },
            uncertainty: [
              ...uncertainty,
              `Gemini generation failed (${errMsg}).`,
            ],
          });
        }
        const fb = generateDeterministicFallback(
          parsedSpec,
          endpoint,
          payload.userValues
        );
        candidateExample = fb.example;
        uncertainty.push(
          ...fb.uncertainty,
          `Gemini fallback triggered due to API error: ${errMsg}`
        );
        generationMode = "deterministic_fallback";
        modelUsed = undefined;
        fallbackReason = errMsg;
      }
    }
  }

  // 5. Validate generated example against OpenAPI schema + AJV + secret-leak guard
  const validationReport = validateExampleAgainstEndpoint(
    candidateExample,
    endpoint,
    parsedSpec.baseUrl,
    parsedSpec.rawSpec,
    configuredApiKey
  );

  // Also check schema completeness
  const schemaIssues = inspectEndpointCompleteness(endpoint);
  if (schemaIssues.length > 0) {
    validationReport.errors.push(...schemaIssues);
    for (const issue of schemaIssues) {
      if (issue.category === "missing_required") {
        validationReport.missing_required_fields.push(issue.field);
      }
    }
    validationReport.valid = false;
  }

  if (generationMode === "deterministic_fallback" && fallbackReason) {
    specWarnings.push({
      field: "gemini_api",
      category: "warning",
      message: `${fallbackReason}. Generated using deterministic schema fallback (not AI-synthesized).`,
    });
  }

  validationReport.warnings = [...specWarnings, ...validationReport.warnings];

  const contract: OutputContract = {
    contract_version: "1.0.0",
    prompt_version: PROMPT_VERSION,
    source: {
      title: parsedSpec.title,
      openapi_version: parsedSpec.openapiVersion,
      base_url: parsedSpec.baseUrl,
      endpoint: endpoint.path,
      method: endpoint.method,
      generation_mode: generationMode,
      ...(modelUsed ? { model: modelUsed } : {}),
      ...(fallbackReason ? { fallback_reason: fallbackReason } : {}),
    },
    examples: [candidateExample],
    validation: validationReport,
    uncertainty: Array.from(new Set(uncertainty)),
  };

  return finalizeContract(contract);
}
