export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ValidationIssueCategory =
  | "missing_required"
  | "invalid_type"
  | "enum_mismatch"
  | "structure_error"
  | "endpoint_error"
  | "contract_error"
  | "unexpected_field"
  | "warning";

export interface ValidationIssue {
  field: string;
  category: ValidationIssueCategory;
  message: string;
  expected?: string;
  received?: string;
}

export interface OpenApiParameter {
  name: string;
  in: "path" | "query" | "header" | "cookie";
  required: boolean;
  description?: string;
  schema: Record<string, unknown>;
}

export interface ParsedEndpoint {
  path: string;
  method: HttpMethod;
  summary?: string;
  description?: string;
  operationId?: string;
  parameters: OpenApiParameter[];
  requestBodySchema: Record<string, unknown> | null;
  requestBodyRequired: boolean;
  contentType?: string;
  unsupportedFeatures: string[];
}

export interface ParsedOpenApiSpec {
  title: string;
  version: string;
  openapiVersion: string;
  baseUrl: string;
  endpoints: ParsedEndpoint[];
  warnings: string[];
  rawSpec: Record<string, unknown>;
}

export interface GeneratedExample {
  method: HttpMethod;
  endpoint_template: string;
  url: string;
  path_params: Record<string, string | number | boolean>;
  query_params: Record<string, string | number | boolean | Array<string | number>>;
  headers: Record<string, string>;
  request_body: unknown;
  notes?: string;
}

export interface OutputContract {
  contract_version: "1.0.0";
  prompt_version: "api-example-generator-v1.0";
  source: {
    title: string;
    openapi_version: string;
    base_url: string;
    endpoint: string;
    method: string;
    generation_mode: "gemini" | "deterministic_fallback" | "rejected";
    model?: string;
    fallback_reason?: string;
  };
  examples: GeneratedExample[];
  validation: {
    valid: boolean;
    missing_required_fields: string[];
    incorrect_data_types: ValidationIssue[];
    errors: ValidationIssue[];
    warnings: ValidationIssue[];
  };
  uncertainty: string[];
}

export interface GenerateRequestPayload {
  openApiJson: string;
  endpoint: string;
  method: HttpMethod;
  userValues?: {
    path_params?: Record<string, unknown>;
    query_params?: Record<string, unknown>;
    headers?: Record<string, unknown>;
    request_body?: unknown;
  };
  allowDeterministicFallback?: boolean;
  simulateCandidateOverride?: Partial<GeneratedExample>;
}

export interface AcceptanceTestResult {
  id: string;
  name: string;
  description: string;
  passed: boolean;
  durationMs: number;
  expectedSummary: string;
  actualSummary: string;
  contract?: OutputContract;
  error?: string;
}
