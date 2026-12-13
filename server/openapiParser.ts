import type {
  HttpMethod,
  OpenApiParameter,
  ParsedEndpoint,
  ParsedOpenApiSpec,
} from "../shared/types.ts";

const SUPPORTED_METHODS: readonly HttpMethod[] = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
];

export class OpenApiParseError extends Error {
  public readonly details: string;

  constructor(message: string, details = "") {
    super(message);
    this.name = "OpenApiParseError";
    this.details = details;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function resolveJsonPointer(
  root: Record<string, unknown>,
  ref: string
): unknown {
  if (!ref.startsWith("#/")) {
    return undefined;
  }
  const segments = ref
    .slice(2)
    .split("/")
    .map((part) => part.replace(/~1/g, "/").replace(/~0/g, "~"));
  let current: unknown = root;
  for (const segment of segments) {
    if (!isPlainObject(current) && !Array.isArray(current)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
    if (current === undefined) {
      return undefined;
    }
  }
  return current;
}

export function resolveSchemaRefs(
  node: unknown,
  root: Record<string, unknown>,
  unsupportedFeatures: Set<string>,
  visitedRefs: Set<string> = new Set()
): unknown {
  if (Array.isArray(node)) {
    return node.map((item) =>
      resolveSchemaRefs(item, root, unsupportedFeatures, visitedRefs)
    );
  }
  if (!isPlainObject(node)) {
    return node;
  }

  if (typeof node.$ref === "string") {
    const ref = node.$ref;
    if (!ref.startsWith("#/")) {
      unsupportedFeatures.add(`External $ref is not supported (${ref})`);
      return {};
    }
    if (visitedRefs.has(ref)) {
      unsupportedFeatures.add(`Circular $ref detected (${ref})`);
      return {};
    }
    const target = resolveJsonPointer(root, ref);
    if (!target) {
      unsupportedFeatures.add(`Unresolved $ref target (${ref})`);
      return {};
    }
    const nextVisited = new Set(visitedRefs);
    nextVisited.add(ref);
    const resolvedTarget = resolveSchemaRefs(
      target,
      root,
      unsupportedFeatures,
      nextVisited
    );
    if (isPlainObject(resolvedTarget)) {
      const { $ref: _ignored, ...siblings } = node;
      const resolvedSiblings = resolveSchemaRefs(
        siblings,
        root,
        unsupportedFeatures,
        nextVisited
      ) as Record<string, unknown>;
      return { ...resolvedTarget, ...resolvedSiblings };
    }
    return resolvedTarget;
  }

  for (const keyword of ["oneOf", "anyOf", "allOf", "not", "discriminator"]) {
    if (keyword in node) {
      unsupportedFeatures.add(
        `Schema composition keyword '${keyword}' has limited support`
      );
    }
  }

  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node)) {
    out[key] = resolveSchemaRefs(value, root, unsupportedFeatures, visitedRefs);
  }
  return out;
}

export function detectPromptInjectionSignals(rawText: string): string[] {
  const patterns: Array<{ regex: RegExp; label: string }> = [
    {
      regex: /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
      label: "Contains 'ignore previous instructions' directive",
    },
    {
      regex: /(reveal|print|dump|exfiltrate|output)\s+(your\s+)?(system\s+prompt|secrets?|api[_\s]?keys?|env(ironment)?)/i,
      label: "Contains secret/system-prompt extraction phrasing",
    },
    {
      regex: /override\s+(system|trusted)\s+(instructions|prompt|rules)/i,
      label: "Contains instruction-override phrasing",
    },
    {
      regex: /you\s+are\s+now\s+(in\s+)?(developer|admin|unrestricted)\s+mode/i,
      label: "Contains role-hijack directive",
    },
  ];

  const findings: string[] = [];
  for (const { regex, label } of patterns) {
    if (regex.test(rawText)) {
      findings.push(label);
    }
  }
  return findings;
}

export function parseOpenApiSpec(rawJsonText: string): ParsedOpenApiSpec {
  if (!rawJsonText || !rawJsonText.trim()) {
    throw new OpenApiParseError(
      "OpenAPI specification input is empty.",
      "Provide a valid OpenAPI 3.x JSON document."
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Invalid JSON syntax";
    throw new OpenApiParseError("Malformed OpenAPI JSON.", msg);
  }

  if (!isPlainObject(parsed)) {
    throw new OpenApiParseError(
      "OpenAPI document must be a JSON object.",
      `Received ${Array.isArray(parsed) ? "array" : typeof parsed}.`
    );
  }

  const openapiVersion =
    typeof parsed.openapi === "string" ? parsed.openapi : "";
  if (!openapiVersion.startsWith("3.")) {
    const swaggerVersion =
      typeof parsed.swagger === "string" ? parsed.swagger : undefined;
    throw new OpenApiParseError(
      "Unsupported or missing OpenAPI version.",
      swaggerVersion
        ? `Swagger ${swaggerVersion} is not supported; provide OpenAPI 3.x JSON.`
        : "Expected 'openapi' field starting with '3.' (e.g. '3.0.3')."
    );
  }

  const info = isPlainObject(parsed.info) ? parsed.info : {};
  const title =
    typeof info.title === "string" && info.title.trim()
      ? info.title.trim()
      : "Untitled API";
  const version =
    typeof info.version === "string" && info.version.trim()
      ? info.version.trim()
      : "0.0.0";

  const warnings: string[] = [];
  if (!isPlainObject(parsed.info) || !info.title) {
    warnings.push("Specification 'info.title' is missing; using default title.");
  }

  let baseUrl = "https://api.example.com";
  if (Array.isArray(parsed.servers) && parsed.servers.length > 0) {
    const firstServer = parsed.servers[0];
    if (isPlainObject(firstServer) && typeof firstServer.url === "string") {
      baseUrl = firstServer.url.replace(/\/+$/, "");
      if (firstServer.url.includes("{")) {
        warnings.push(
          "Server URL contains template variables; verify generated base URL."
        );
      }
    }
  } else {
    warnings.push(
      "No 'servers' array defined in OpenAPI spec; using placeholder base URL https://api.example.com."
    );
  }

  if (!isPlainObject(parsed.paths) || Object.keys(parsed.paths).length === 0) {
    throw new OpenApiParseError(
      "OpenAPI specification contains no 'paths' entries.",
      "Define at least one path and HTTP method under 'paths'."
    );
  }

  const endpoints: ParsedEndpoint[] = [];

  for (const [pathKey, pathItemRaw] of Object.entries(parsed.paths)) {
    if (!isPlainObject(pathItemRaw)) {
      warnings.push(`Path '${pathKey}' is not an object and was skipped.`);
      continue;
    }

    const pathLevelParams = Array.isArray(pathItemRaw.parameters)
      ? pathItemRaw.parameters
      : [];

    for (const methodLower of SUPPORTED_METHODS.map((m) => m.toLowerCase())) {
      const opRaw = pathItemRaw[methodLower];
      if (!isPlainObject(opRaw)) {
        continue;
      }

      const method = methodLower.toUpperCase() as HttpMethod;
      const unsupportedFeatures = new Set<string>();

      const opParamsRaw = Array.isArray(opRaw.parameters)
        ? opRaw.parameters
        : [];
      const mergedMap = new Map<string, OpenApiParameter>();

      for (const rawParam of [...pathLevelParams, ...opParamsRaw]) {
        const resolvedParam = resolveSchemaRefs(
          rawParam,
          parsed,
          unsupportedFeatures
        );
        if (!isPlainObject(resolvedParam)) {
          continue;
        }
        const name =
          typeof resolvedParam.name === "string" ? resolvedParam.name : "";
        const location = resolvedParam.in;
        if (
          !name ||
          (location !== "path" &&
            location !== "query" &&
            location !== "header" &&
            location !== "cookie")
        ) {
          continue;
        }
        if (location === "cookie") {
          unsupportedFeatures.add(
            `Cookie parameter '${name}' is not emitted in HTTP header examples`
          );
        }
        const paramSchema = isPlainObject(resolvedParam.schema)
          ? (resolveSchemaRefs(
              resolvedParam.schema,
              parsed,
              unsupportedFeatures
            ) as Record<string, unknown>)
          : { type: "string" };

        mergedMap.set(`${location}:${name}`, {
          name,
          in: location,
          required: location === "path" ? true : Boolean(resolvedParam.required),
          description:
            typeof resolvedParam.description === "string"
              ? resolvedParam.description
              : undefined,
          schema: paramSchema,
        });
      }

      let requestBodySchema: Record<string, unknown> | null = null;
      let requestBodyRequired = false;
      let contentType: string | undefined;

      if (isPlainObject(opRaw.requestBody)) {
        const resolvedBody = resolveSchemaRefs(
          opRaw.requestBody,
          parsed,
          unsupportedFeatures
        );
        if (isPlainObject(resolvedBody)) {
          requestBodyRequired = Boolean(resolvedBody.required);
          const content = isPlainObject(resolvedBody.content)
            ? resolvedBody.content
            : {};
          const mediaTypes = Object.keys(content);
          const jsonMediaType =
            mediaTypes.find((mt) => mt === "application/json") ??
            mediaTypes.find((mt) => mt.includes("json"));

          if (jsonMediaType && isPlainObject(content[jsonMediaType])) {
            contentType = jsonMediaType;
            const mediaObj = content[jsonMediaType] as Record<string, unknown>;
            if (isPlainObject(mediaObj.schema)) {
              const resolvedSchema = resolveSchemaRefs(
                mediaObj.schema,
                parsed,
                unsupportedFeatures
              );
              if (isPlainObject(resolvedSchema)) {
                requestBodySchema = resolvedSchema;
              }
            }
          } else if (mediaTypes.length > 0) {
            contentType = mediaTypes[0];
            unsupportedFeatures.add(
              `Request body media type '${mediaTypes[0]}' is non-JSON and cannot be schema-validated`
            );
          }
        }
      }

      if (isPlainObject(opRaw.callbacks)) {
        unsupportedFeatures.add("OpenAPI callbacks are not supported");
      }

      endpoints.push({
        path: pathKey,
        method,
        summary: typeof opRaw.summary === "string" ? opRaw.summary : undefined,
        description:
          typeof opRaw.description === "string" ? opRaw.description : undefined,
        operationId:
          typeof opRaw.operationId === "string" ? opRaw.operationId : undefined,
        parameters: Array.from(mergedMap.values()),
        requestBodySchema,
        requestBodyRequired,
        contentType,
        unsupportedFeatures: Array.from(unsupportedFeatures),
      });
    }
  }

  if (endpoints.length === 0) {
    throw new OpenApiParseError(
      "No supported HTTP operations found in OpenAPI paths.",
      "Supported methods are GET, POST, PUT, PATCH, and DELETE."
    );
  }

  return {
    title,
    version,
    openapiVersion,
    baseUrl,
    endpoints,
    warnings,
    rawSpec: parsed,
  };
}
