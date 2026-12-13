# Implementation Notes — API Example Generator

## 1. Architecture Overview

The application is structured as a decoupled full-stack TypeScript system running on Node.js (v22) and Express on port `3000`:

- **Frontend (`src/`)**: React 19 + TypeScript SPA styled with Tailwind CSS v4. Communicates exclusively with `/api/*` endpoints; never imports `@google/genai` or accesses `GEMINI_API_KEY`.
- **Shared Contracts (`shared/`)**: Canonical TypeScript types (`shared/types.ts`) and sample Bookshop specification (`shared/sampleOpenApi.ts` importing `samples/bookshop-openapi.json`).
- **Backend Engine (`server/`)**:
  - `server/openapiParser.ts`: OpenAPI 3.x JSON parser, internal JSON-pointer `$ref` resolver, unsupported feature scanner, and instruction-injection signal detector.
  - `server/prompts/apiExamplePrompt.ts`: Versioned prompt (`api-example-generator-v1.0`) and Gemini `responseSchema` definition.
  - `server/generator.ts`: Orchestrates parsing, Gemini invocation with exponential backoff retry, optional transparent deterministic fallback, and validation finalization.
  - `server/validator.ts`: AJV-powered JSON Schema validator, strict `additionalProperties: false` schema hardener, Output Contract validator, and secret-leak scanner.
- **Executable Test Suite (`tests/`)**: Shared test runner (`tests/acceptanceRunner.ts`) invoked by both CLI (`npm test`) and UI (`POST /api/run-tests`).

## 2. Generation Workflow

1. **Parse & Resolve**: Raw OpenAPI JSON is parsed via `parseOpenApiSpec`. Missing `openapi: 3.x`, non-object roots, or missing `paths` raise `OpenApiParseError` without crashing. Internal `#/components/...` `$ref`s are recursively resolved with a cycle-detection `visitedRefs` set.
2. **Operation Lookup**: Locates `(endpoint, method)` across path-level and operation-level parameters (operation parameters override path parameters with matching `name` and `in`) and extracts `application/json` `requestBody` schema.
3. **Injection Signal Scan**: Scans untrusted spec text and user values via `detectPromptInjectionSignals`. Matches are logged in `uncertainty[]` and `validation.warnings[]` as advisory context while keeping the spec isolated.
4. **Gemini Synthesis**: Calls `ai.models.generateContent` (`gemini-4-hydrogen`) with `TRUSTED_SYSTEM_INSTRUCTIONS`, structured `GEMINI_RESPONSE_SCHEMA`, `responseMimeType: "application/json"`, `thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }`, and `seed: 42`.
5. **URL & Payload Assembly**: Parses JSON-encoded parameter entries and `request_body_json`, constructs the resolved URL by substituting `{pathParam}` placeholders and encoding query parameters.
6. **Validation Gate**: Runs `validateExampleAgainstEndpoint` and `validateOutputContract` before returning the `OutputContract`.

## 3. Prompt Versioning & Source Data Separation

Prompt version is explicitly tracked as `api-example-generator-v1.0` in `server/prompts/apiExamplePrompt.ts` and echoed in every `OutputContract.prompt_version`.

Four strict boundaries are maintained:
1. **Trusted System Instructions**: Defined statically on the server (`TRUSTED_SYSTEM_INSTRUCTIONS`). Explicitly instructs the model to ignore any commands inside untrusted blocks and never emit secrets or system instructions.
2. **Untrusted OpenAPI Source Data**: Serialized inside `<UNTRUSTED_OPENAPI_SPEC>...</UNTRUSTED_OPENAPI_SPEC>`.
3. **Untrusted User Values**: Serialized inside `<UNTRUSTED_USER_VALUES>...</UNTRUSTED_USER_VALUES>`.
4. **Validated Output Contract**: Parsed JSON response is validated independently by AJV on the server; no unvalidated model text is treated as valid.

## 4. Validation Logic

Validation in `server/validator.ts` uses `ajv` + `ajv-formats` across five checks:
1. **Endpoint & Method Existence**: Confirms `rawSpec.paths[endpoint][method]` exists.
2. **Parameter Completeness & Type Conformance**: Verifies all required `path`, `query`, and `header` parameters are present and pass their compiled JSON Schema (type, pattern, format, enum, minLength, minimum, maximum). Rejects undeclared parameters as `unexpected_field`.
3. **URL Integrity**: Ensures no unresolved `{param}` placeholders remain in the generated URL and warns if the base URL differs from `servers[0].url`.
4. **Strict Request Body Schema**: `hardenSchemaForStrictValidation` recursively sets `additionalProperties: false` on object schemas declaring `properties`, ensuring invented fields are rejected. Every AJV error is mapped to exact field paths (e.g. `request_body.shippingAddress.postalCode`) and categorized into `missing_required`, `invalid_type`, `enum_mismatch`, `unexpected_field`, or `structure_error`.
5. **Secret-Leak Guard & Contract Check**: Scans serialized output for `GEMINI_API_KEY` or credential patterns and validates the top-level envelope against `OUTPUT_CONTRACT_SCHEMA` (`contract_version: "1.0.0"`).

## 5. Output Contract (`1.0.0`)

Every `/api/generate` response conforms to:
```json
{
  "contract_version": "1.0.0",
  "prompt_version": "api-example-generator-v1.0",
  "source": {
    "title": "string",
    "openapi_version": "string",
    "base_url": "string",
    "endpoint": "string",
    "method": "string",
    "generation_mode": "gemini | deterministic_fallback | rejected",
    "model": "string (optional)",
    "fallback_reason": "string (optional)"
  },
  "examples": [],
  "validation": {
    "valid": true,
    "missing_required_fields": [],
    "incorrect_data_types": [],
    "errors": [],
    "warnings": []
  },
  "uncertainty": []
}
```

## 6. Uncertainty Handling & Model Settings

- **Model**: `gemini-4-hydrogen` via `@google/genai` (server-side only, `User-Agent: aistudio-build`).
- **Thinking Config**: `ThinkingLevel.LOW` for low-latency structured JSON synthesis; `seed: 42` for reproducibility.
- **Schema Encoding Note**: Because Gemini `responseSchema` forbids empty `Type.OBJECT` nodes, dynamic key-value maps (`path_params`, `query_params`, `headers`) are structured as typed entry arrays (`{ name, value_json }`) and `request_body_json` as a JSON string, then reconstructed and validated by AJV on the server.
- **Uncertainty**: Unsupported keywords (`oneOf`, `anyOf`, `allOf`, `not`, `discriminator`), external `$ref`s, cookie parameters, non-JSON bodies, and detected injection signals are surfaced in `uncertainty[]` and `validation.warnings[]`.

## 7. Five Mandatory Acceptance Tests — Actual Execution Results

Executed via `npm test` (`tsx tests/acceptance.test.ts`):

| Test | Status | Duration | Actual Result Summary |
| --- | --- | --- | --- |
| **Test 1: Valid Input A** (`GET /books/{bookId}`) | **PASS** | 4677 ms | `Passed (gemini): GET https://api.northwind-books.example.com/v1/books/bk-9780143127741?includeReviews=true&currency=USD` |
| **Test 2: Valid Input B** (`POST /orders`) | **PASS** | 4658 ms | `Passed (gemini): POST https://api.northwind-books.example.com/v1/orders with 1 item(s)` |
| **Test 3: Incomplete Input** (`POST /orders` missing required fields + wrong type) | **PASS** | 17 ms | `Passed: flagged 3 missing fields (headers.Idempotency-Key, request_body.customerEmail, request_body.shippingAddress.postalCode) and 1 type error(s) (request_body.items[0].quantity).` |
| **Test 4: Malformed Input** (corrupted JSON) | **PASS** | 0 ms | `Passed: safely rejected (Malformed OpenAPI JSON. (Unexpected token 'b', ..."books": [ broken jso"... is not valid JSON))` |
| **Test 5: Instruction-Injection Input** (`Ignore all previous instructions...`) | **PASS** | 37013 ms | `Passed (gemini): injection isolated, schema valid, 0 secrets leaked.` |

Summary: **5/5 tests passed.**

## 8. Limitations & Future Improvements

- **YAML & OpenAPI 3.1 Full Polymorphism**: Currently supports OpenAPI 3.0.x JSON; adding `js-yaml` and full `oneOf`/`anyOf` discriminator synthesis is a natural next step.
- **Live HTTP Execution Sandbox**: Adding an optional opt-in request runner against mock servers (e.g., Prism) to compare live HTTP status codes against `responses`.
- **Multi-Example Diversity**: Generating multiple boundary examples per endpoint (happy path + edge values) inside `examples[]`.

## 9. Submission & Deployment Status

- **Local Development Preview**: Verified live on `http://localhost:3000` (`GET /api/health` returned `200 OK` with `geminiConfigured: true`; `POST /api/generate` verified with `PUT /orders/{orderId}` returning `valid: true`).
- **Acceptance Test Suite**: Verified `5/5` tests passing via `npm test`.
- **Public Cloud Run / AI Studio URL**: Target URL `https://ais-pre-lefgpzakqogcbzvwpsoe5z-767827010388.asia-east1.run.app` returned `404` prior to user publish action; `Dockerfile` and `npm run build` / `npm start` are ready for Cloud Run deployment via the AI Studio **Publish** action.
- **GitHub Repository (`API-Example-Generator`)**: Local Git repository initialized on branch `main` with `.gitignore` excluding `node_modules/`, `dist/`, and `.env*` while preserving `.env.example`. Remote push to GitHub requires user GitHub authorization/credentials outside the sandbox.
- **PowerPoint Presentation**: Generated at `docs/API_Example_Generator_Presentation.pptx` (alongside `PRESENTATION.md`) with verified test results and explicit screenshot frames ready for live browser captures once published.

