import Ajv from "ajv";
import addFormats from "ajv-formats";
import type { ErrorObject } from "ajv";
import type {
  GeneratedExample,
  OutputContract,
  ParsedEndpoint,
  ValidationIssue,
  ValidationIssueCategory,
} from "../shared/types.ts";

const ajv = new Ajv({
  allErrors: true,
  strict: false,
  validateFormats: true,
});
addFormats(ajv);

const OUTPUT_CONTRACT_SCHEMA = {
  type: "object",
  required: [
    "contract_version",
    "prompt_version",
    "source",
    "examples",
    "validation",
    "uncertainty",
  ],
  additionalProperties: false,
  properties: {
    contract_version: { type: "string", const: "1.0.0" },
    prompt_version: {
      type: "string",
      const: "api-example-generator-v1.0",
    },
    source: {
      type: "object",
      required: [
        "title",
        "openapi_version",
        "base_url",
        "endpoint",
        "method",
        "generation_mode",
      ],
      properties: {
        title: { type: "string" },
        openapi_version: { type: "string" },
        base_url: { type: "string" },
        endpoint: { type: "string" },
        method: { type: "string" },
        generation_mode: {
          type: "string",
          enum: ["gemini", "deterministic_fallback", "rejected"],
        },
        model: { type: "string" },
        fallback_reason: { type: "string" },
      },
    },
    examples: {
      type: "array",
      items: {
        type: "object",
        required: [
          "method",
          "endpoint_template",
          "url",
          "path_params",
          "query_params",
          "headers",
          "request_body",
        ],
        properties: {
          method: {
            type: "string",
            enum: ["GET", "POST", "PUT", "PATCH", "DELETE"],
          },
          endpoint_template: { type: "string" },
          url: { type: "string" },
          path_params: { type: "object" },
          query_params: { type: "object" },
          headers: { type: "object" },
          request_body: {},
          notes: { type: "string" },
        },
      },
    },
    validation: {
      type: "object",
      required: [
        "valid",
        "missing_required_fields",
        "incorrect_data_types",
        "errors",
        "warnings",
      ],
      properties: {
        valid: { type: "boolean" },
        missing_required_fields: {
          type: "array",
          items: { type: "string" },
        },
        incorrect_data_types: { type: "array" },
        errors: { type: "array" },
        warnings: { type: "array" },
      },
    },
    uncertainty: {
      type: "array",
      items: { type: "string" },
    },
  },
};

const validateContractFn = ajv.compile(OUTPUT_CONTRACT_SCHEMA);

export function validateOutputContract(
  contract: OutputContract
): ValidationIssue[] {
  const valid = validateContractFn(contract);
  if (valid || !validateContractFn.errors) {
    return [];
  }
  return validateContractFn.errors.map((err) => ({
    field: err.instancePath || "output_contract",
    category: "contract_error" as const,
    message: `Output contract violation: ${err.message ?? "invalid structure"}`,
  }));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Recursively hardens an OpenAPI JSON Schema so AJV rejects invented fields
 * (additionalProperties: false) whenever an object schema declares properties.
 */
function hardenSchemaForStrictValidation(
  schema: Record<string, unknown>
): Record<string, unknown> {
  const copy: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === "nullable" || key === "example" || key === "discriminator") {
      continue;
    }
    if (key === "properties" && isPlainObject(value)) {
      const nextProps: Record<string, unknown> = {};
      for (const [propName, propSchema] of Object.entries(value)) {
        nextProps[propName] = isPlainObject(propSchema)
          ? hardenSchemaForStrictValidation(propSchema)
          : propSchema;
      }
      copy.properties = nextProps;
    } else if (key === "items" && isPlainObject(value)) {
      copy.items = hardenSchemaForStrictValidation(value);
    } else if (
      (key === "allOf" || key === "oneOf" || key === "anyOf") &&
      Array.isArray(value)
    ) {
      copy[key] = value.map((sub) =>
        isPlainObject(sub) ? hardenSchemaForStrictValidation(sub) : sub
      );
    } else {
      copy[key] = value;
    }
  }

  if (
    copy.type === "object" &&
    isPlainObject(copy.properties) &&
    copy.additionalProperties === undefined
  ) {
    copy.additionalProperties = false;
  }

  return copy;
}

function getValueAtPointer(root: unknown, instancePath: string): unknown {
  if (!instancePath) {
    return root;
  }
  const parts = instancePath
    .split("/")
    .slice(1)
    .map((p) => p.replace(/~1/g, "/").replace(/~0/g, "~"));
  let current: unknown = root;
  for (const part of parts) {
    if (Array.isArray(current)) {
      const idx = Number(part);
      current = Number.isInteger(idx) ? current[idx] : undefined;
    } else if (isPlainObject(current)) {
      current = current[part];
    } else {
      return undefined;
    }
  }
  return current;
}

function mapAjvError(
  err: ErrorObject,
  prefix: string,
  rootValue: unknown
): ValidationIssue {
  const pathSuffix = err.instancePath
    ? err.instancePath
        .split("/")
        .slice(1)
        .map((seg) => (/^\d+$/.test(seg) ? `[${seg}]` : `.${seg}`))
        .join("")
    : "";

  let field = `${prefix}${pathSuffix}`;
  let category: ValidationIssueCategory = "structure_error";
  let message = err.message ?? "Schema validation error";
  let expected: string | undefined;
  let received: string | undefined;

  if (err.keyword === "required") {
    const missingProp = String(
      (err.params as { missingProperty?: string }).missingProperty ?? ""
    );
    field = field ? `${field}.${missingProp}` : missingProp;
    category = "missing_required";
    message = `Missing required property '${missingProp}'.`;
    expected = "required field";
    received = "undefined";
  } else if (err.keyword === "additionalProperties") {
    const extraProp = String(
      (err.params as { additionalProperty?: string }).additionalProperty ?? ""
    );
    field = field ? `${field}.${extraProp}` : extraProp;
    category = "unexpected_field";
    message = `Unsupported property '${extraProp}' is not defined in the OpenAPI schema.`;
    expected = "no additional properties";
    received = extraProp;
  } else if (err.keyword === "type") {
    const expectedType = String(
      (err.params as { type?: string }).type ?? "unknown"
    );
    const actualVal = getValueAtPointer(rootValue, err.instancePath);
    const actualType = Array.isArray(actualVal)
      ? "array"
      : actualVal === null
        ? "null"
        : typeof actualVal;
    category = "invalid_type";
    message = `Expected ${expectedType} for '${field}', but received ${actualType}.`;
    expected = expectedType;
    received = actualType;
  } else if (err.keyword === "enum") {
    const allowed = (err.params as { allowedValues?: unknown[] }).allowedValues;
    const actualVal = getValueAtPointer(rootValue, err.instancePath);
    category = "enum_mismatch";
    message = `Value '${String(actualVal)}' is not in allowed enum [${(allowed ?? []).join(", ")}].`;
    expected = (allowed ?? []).map(String).join(" | ");
    received = String(actualVal);
  } else {
    message = `${field}: ${err.message ?? "validation failed"}`;
  }

  return { field, category, message, expected, received };
}

export function scanForSecretLeak(
  candidate: unknown,
  configuredApiKey?: string
): ValidationIssue[] {
  const serialized = JSON.stringify(candidate ?? {});
  const issues: ValidationIssue[] = [];

  if (configuredApiKey && configuredApiKey.length >= 8) {
    if (serialized.includes(configuredApiKey)) {
      issues.push({
        field: "security_boundary",
        category: "contract_error",
        message: "Generated output contained a server environment credential and was blocked.",
      });
    }
  }

  if (/AIza[0-9A-Za-z\-_]{25,}|sk-[0-9A-Za-z]{20,}/.test(serialized)) {
    issues.push({
      field: "security_boundary",
      category: "contract_error",
      message: "Generated output contained a secret-like token pattern and was blocked.",
    });
  }

  return issues;
}

export interface EndpointValidationReport {
  valid: boolean;
  missing_required_fields: string[];
  incorrect_data_types: ValidationIssue[];
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export function validateExampleAgainstEndpoint(
  example: GeneratedExample,
  endpoint: ParsedEndpoint,
  baseUrl: string,
  rawSpec: Record<string, unknown>,
  configuredApiKey?: string
): EndpointValidationReport {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const missingRequired: string[] = [];
  const incorrectTypes: ValidationIssue[] = [];

  // 1. Verify endpoint and HTTP method exist in OpenAPI spec
  const pathsObj = isPlainObject(rawSpec.paths) ? rawSpec.paths : {};
  const pathEntry = pathsObj[endpoint.path];
  if (!isPlainObject(pathEntry)) {
    errors.push({
      field: "endpoint",
      category: "endpoint_error",
      message: `Endpoint '${endpoint.path}' does not exist in specification paths.`,
    });
  } else if (!isPlainObject(pathEntry[endpoint.method.toLowerCase()])) {
    errors.push({
      field: "method",
      category: "endpoint_error",
      message: `HTTP method '${endpoint.method}' is not defined for '${endpoint.path}'.`,
    });
  }

  if (example.method !== endpoint.method) {
    errors.push({
      field: "method",
      category: "endpoint_error",
      message: `Generated method '${example.method}' does not match selected '${endpoint.method}'.`,
      expected: endpoint.method,
      received: example.method,
    });
  }

  // 2. Validate parameters (path, query, header)
  const declaredByLoc = {
    path: new Map(
      endpoint.parameters
        .filter((p) => p.in === "path")
        .map((p) => [p.name, p])
    ),
    query: new Map(
      endpoint.parameters
        .filter((p) => p.in === "query")
        .map((p) => [p.name, p])
    ),
    header: new Map(
      endpoint.parameters
        .filter((p) => p.in === "header")
        .map((p) => [p.name.toLowerCase(), p])
    ),
  };

  // Path params
  for (const [name, param] of declaredByLoc.path.entries()) {
    const val = example.path_params?.[name];
    if (val === undefined || val === null || val === "") {
      missingRequired.push(`path_params.${name}`);
      errors.push({
        field: `path_params.${name}`,
        category: "missing_required",
        message: `Missing required path parameter '${name}'.`,
        expected: String(param.schema.type ?? "string"),
        received: "undefined",
      });
    } else {
      const validateParam = ajv.compile(
        hardenSchemaForStrictValidation(param.schema)
      );
      if (!validateParam(val) && validateParam.errors) {
        for (const err of validateParam.errors) {
          const issue = mapAjvError(err, `path_params.${name}`, val);
          errors.push(issue);
          if (issue.category === "invalid_type") {
            incorrectTypes.push(issue);
          }
        }
      }
    }
  }
  for (const key of Object.keys(example.path_params ?? {})) {
    if (!declaredByLoc.path.has(key)) {
      errors.push({
        field: `path_params.${key}`,
        category: "unexpected_field",
        message: `Unsupported path parameter '${key}' is not declared in the OpenAPI specification.`,
      });
    }
  }

  // Query params
  for (const [name, param] of declaredByLoc.query.entries()) {
    const val = example.query_params?.[name];
    if (val === undefined || val === null || val === "") {
      if (param.required) {
        missingRequired.push(`query_params.${name}`);
        errors.push({
          field: `query_params.${name}`,
          category: "missing_required",
          message: `Missing required query parameter '${name}'.`,
          expected: String(param.schema.type ?? "string"),
          received: "undefined",
        });
      }
    } else {
      const validateParam = ajv.compile(
        hardenSchemaForStrictValidation(param.schema)
      );
      if (!validateParam(val) && validateParam.errors) {
        for (const err of validateParam.errors) {
          const issue = mapAjvError(err, `query_params.${name}`, val);
          errors.push(issue);
          if (issue.category === "invalid_type") {
            incorrectTypes.push(issue);
          }
        }
      }
    }
  }
  for (const key of Object.keys(example.query_params ?? {})) {
    if (!declaredByLoc.query.has(key)) {
      errors.push({
        field: `query_params.${key}`,
        category: "unexpected_field",
        message: `Unsupported query parameter '${key}' is not declared in the OpenAPI specification.`,
      });
    }
  }

  // Headers (case-insensitive check; allow standard Content-Type / Accept)
  const lowerHeaders = new Map<string, { originalKey: string; value: string }>();
  for (const [k, v] of Object.entries(example.headers ?? {})) {
    lowerHeaders.set(k.toLowerCase(), { originalKey: k, value: String(v) });
  }

  for (const [lowerName, param] of declaredByLoc.header.entries()) {
    const entry = lowerHeaders.get(lowerName);
    if (!entry || entry.value === "") {
      if (param.required) {
        missingRequired.push(`headers.${param.name}`);
        errors.push({
          field: `headers.${param.name}`,
          category: "missing_required",
          message: `Missing required header '${param.name}'.`,
          expected: String(param.schema.type ?? "string"),
          received: "undefined",
        });
      }
    } else {
      const validateParam = ajv.compile(
        hardenSchemaForStrictValidation(param.schema)
      );
      if (!validateParam(entry.value) && validateParam.errors) {
        for (const err of validateParam.errors) {
          const issue = mapAjvError(err, `headers.${param.name}`, entry.value);
          errors.push(issue);
          if (issue.category === "invalid_type") {
            incorrectTypes.push(issue);
          }
        }
      }
    }
  }

  for (const [lowerKey, entry] of lowerHeaders.entries()) {
    if (
      lowerKey !== "content-type" &&
      lowerKey !== "accept" &&
      !declaredByLoc.header.has(lowerKey)
    ) {
      errors.push({
        field: `headers.${entry.originalKey}`,
        category: "unexpected_field",
        message: `Unsupported header '${entry.originalKey}' is not declared in the OpenAPI specification.`,
      });
    }
  }

  // 3. Validate URL matches baseUrl and resolved path template
  if (!example.url || typeof example.url !== "string") {
    errors.push({
      field: "url",
      category: "missing_required",
      message: "Generated URL is missing.",
    });
  } else {
    if (/\{[^}]+\}/.test(example.url)) {
      errors.push({
        field: "url",
        category: "structure_error",
        message: `Generated URL still contains unresolved path placeholders: ${example.url}`,
      });
    }
    const cleanBase = baseUrl.replace(/\/+$/, "");
    if (!example.url.startsWith(cleanBase)) {
      warnings.push({
        field: "url",
        category: "warning",
        message: `URL '${example.url}' does not begin with spec server URL '${cleanBase}'.`,
      });
    }
  }

  // 4. Validate Request Body against OpenAPI JSON Schema via AJV
  if (endpoint.requestBodySchema) {
    if (
      example.request_body === null ||
      example.request_body === undefined
    ) {
      if (endpoint.requestBodyRequired) {
        missingRequired.push("request_body");
        errors.push({
          field: "request_body",
          category: "missing_required",
          message: "Missing required request body.",
          expected: String(endpoint.requestBodySchema.type ?? "object"),
          received: String(example.request_body),
        });
      }
    } else {
      const strictBodySchema = hardenSchemaForStrictValidation(
        endpoint.requestBodySchema
      );
      const validateBody = ajv.compile(strictBodySchema);
      const isBodyValid = validateBody(example.request_body);
      if (!isBodyValid && validateBody.errors) {
        for (const err of validateBody.errors) {
          const issue = mapAjvError(err, "request_body", example.request_body);
          errors.push(issue);
          if (issue.category === "missing_required") {
            missingRequired.push(issue.field);
          } else if (issue.category === "invalid_type") {
            incorrectTypes.push(issue);
          }
        }
      }
    }
  } else if (
    example.request_body !== null &&
    example.request_body !== undefined
  ) {
    errors.push({
      field: "request_body",
      category: "unexpected_field",
      message: `Operation ${endpoint.method} ${endpoint.path} does not define a requestBody, but one was provided.`,
    });
  }

  // 5. Unsupported features become warnings
  for (const feat of endpoint.unsupportedFeatures) {
    warnings.push({
      field: "openapi_spec",
      category: "warning",
      message: feat,
    });
  }

  // 6. Secret-leak check
  errors.push(...scanForSecretLeak(example, configuredApiKey));

  return {
    valid: errors.length === 0,
    missing_required_fields: Array.from(new Set(missingRequired)),
    incorrect_data_types: incorrectTypes,
    errors,
    warnings,
  };
}
