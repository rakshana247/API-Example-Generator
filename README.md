# API Example Generator

A full-stack generative AI developer tool that parses OpenAPI 3.x JSON specifications, synthesizes realistic HTTP request examples via the Gemini API, and enforces strict schema and contract validation with AJV.

## Problem Statement

Writing accurate, schema-compliant HTTP request examples from OpenAPI specifications is time-consuming and error-prone—especially across deeply nested request bodies, enum constraints, path/query/header parameters, and `$ref` components. Conversely, unconstrained LLM outputs often hallucinate unsupported parameters, violate field types, or succumb to prompt injection hidden inside untrusted specification descriptions.

This prototype solves both problems by pairing structured Gemini generation (`gemini-4-hydrogen`) with strict trust-boundary isolation and deterministic AJV JSON Schema validation before any output is surfaced.

## Key Features

- **OpenAPI 3.x Parser & `$ref` Resolver**: Extracts operations (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`), resolves internal `#/components/*` references with cycle detection, and surfaces unsupported OpenAPI keywords.
- **Server-Side Gemini Generation**: Synthesizes realistic synthetic HTTP requests using `@google/genai` with `responseMimeType: "application/json"` and a strict `responseSchema`. Keeps `GEMINI_API_KEY` strictly on the server.
- **Trust-Boundary Prompt Isolation**: Separates trusted system instructions from untrusted OpenAPI metadata and user overrides using explicit XML-style data delimiters (`<UNTRUSTED_OPENAPI_SPEC>`, `<UNTRUSTED_USER_VALUES>`).
- **AJV Schema & Contract Validation**: Validates every generated example for required fields, data types, enum membership, string patterns/formats, object/array structures, invented/unsupported fields, and output contract conformance (`1.0.0`).
- **Developer Dashboard UI**:
  - OpenAPI JSON editor with live parsing, line/character counts, and `Load Sample Spec` / `Reset` controls.
  - Dynamic endpoint and HTTP method selectors.
  - One-click presets for testing Incomplete Payload, Malformed JSON, and Instruction Injection.
  - Structured request view (method, resolved URL, path/query/header tables, request body) and raw Output Contract JSON view with Copy & Download actions.
  - Dedicated Validation panel and live in-app Acceptance Test Runner.
- **Transparent Fallback**: Never masks upstream errors; deterministic schema fallback is only invoked when explicitly requested and is clearly labeled `generation_mode: "deterministic_fallback"`.

## Architecture

```
React + TypeScript SPA (src/)
        │
        ▼ HTTP JSON (/api/parse-spec, /api/generate, /api/run-tests)
Express Server (server.ts)
        ├── OpenAPI Parser (server/openapiParser.ts)
        ├── Versioned Prompt Builder (server/prompts/apiExamplePrompt.ts)
        ├── Generation Engine (server/generator.ts) ──► Gemini API (@google/genai)
        └── AJV Validator & Contract Guard (server/validator.ts)
```

## Technologies

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend**: Node.js (v22), Express 4
- **Generative AI**: `@google/genai` (`gemini-4-hydrogen`)
- **Validation**: `ajv`, `ajv-formats`
- **Sample Data**: Northwind Bookshop API (`samples/bookshop-openapi.json`)

## Installation

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables based on `.env.example`:
   ```bash
   cp .env.example .env
   # Set GEMINI_API_KEY in .env
   ```

## How to Run

- **Development mode** (Express + Vite middleware on port 3000):
  ```bash
  npm run dev
  ```
- **Production build & start** (Cloud Run compatible):
  ```bash
  npm run build
  npm start
  ```

## API Workflow

1. `POST /api/parse-spec`: Accepts `{ openApiJson }`, validates OpenAPI 3.x structure, resolves internal `$ref`s, and returns available endpoints/methods.
2. `POST /api/generate`: Accepts `{ openApiJson, endpoint, method, userValues?, allowDeterministicFallback? }`, runs Gemini synthesis (or explicit fallback), validates the candidate against AJV and the `1.0.0` Output Contract, and returns the structured JSON response.
3. `POST /api/run-tests`: Executes all 5 mandatory acceptance tests live and returns pass/fail diagnostics.

## Sample Input & Output

### Sample Input (`samples/bookshop-openapi.json` — `GET /books/{bookId}`)

Selected endpoint: `/books/{bookId}`, method: `GET`.

### Sample Output Contract (`v1.0.0`)

```json
{
  "contract_version": "1.0.0",
  "prompt_version": "api-example-generator-v1.0",
  "source": {
    "title": "Northwind Bookshop API",
    "openapi_version": "3.0.3",
    "base_url": "https://api.northwind-books.example.com/v1",
    "endpoint": "/books/{bookId}",
    "method": "GET",
    "generation_mode": "gemini",
    "model": "gemini-4-hydrogen"
  },
  "examples": [
    {
      "method": "GET",
      "endpoint_template": "/books/{bookId}",
      "url": "https://api.northwind-books.example.com/v1/books/bk-9780143127741?includeReviews=true&currency=USD",
      "path_params": { "bookId": "bk-9780143127741" },
      "query_params": { "includeReviews": true, "currency": "USD" },
      "headers": {},
      "request_body": null
    }
  ],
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

## Testing Instructions

Run the executable 5-test acceptance suite from the terminal:

```bash
npm test
```

Or click **Run 5 Tests** in the top bar of the running web application.

## Limitations

- OpenAPI 2.0 (Swagger) and YAML specifications are not parsed (OpenAPI 3.x JSON only).
- External `$ref` URLs, polymorphic `oneOf`/`anyOf`/`allOf` composition, and non-JSON media types (`multipart/form-data`, `application/xml`) are flagged in `uncertainty[]` rather than fully synthesized.
- Cookie parameters are noted as unsupported in HTTP header examples.
