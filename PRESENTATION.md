# API Example Generator — 8-Slide Technical Presentation Outline

---

## Slide 1: Project Title
**API Example Generator**
*Schema-Constrained HTTP Request Synthesis & Validation with Gemini AI and AJV*

- **Category:** Generative AI — Developer Productivity & API Tooling
- **Stack:** React 19 + TypeScript · Node.js + Express · Gemini API (`gemini-4-hydrogen`) · AJV JSON Schema
- **Sample Domain:** Northwind Bookshop API (OpenAPI 3.0.3)

---

## Slide 2: Problem Statement
**Why Unconstrained LLM API Examples Fail in Practice**

- Developers spend significant effort crafting valid request payloads from OpenAPI specs with nested `$ref` schemas, enums, regex patterns, and required headers.
- Raw LLM prompting frequently produces:
  - Invented/hallucinated fields not defined in the OpenAPI schema.
  - Type mismatches (e.g., strings for integer quantities) or invalid enum values.
  - Prompt-injection vulnerability when untrusted third-party OpenAPI descriptions contain adversarial directives.
- **Goal:** Build a standalone prototype that synthesizes realistic HTTP request examples while strictly enforcing schema validity, prompt isolation, and structured output contracts.

---

## Slide 3: Proposed Solution
**Neuro-Symbolic Synthesis + Deterministic Schema Verification**

- **Parse & Resolve:** Deterministic OpenAPI 3.x parser resolves internal `$ref` schemas and detects unsupported features.
- **Trust-Boundary Prompting (`api-example-generator-v1.0`):** Isolates untrusted OpenAPI metadata and user values from trusted system rules.
- **Structured AI Generation:** Server-side `gemini-4-hydrogen` with JSON response mode and explicit `responseSchema`.
- **Zero-Trust Post-Validation:** Every output passes AJV JSON Schema validation (`additionalProperties: false`), parameter checks, secret-leak scanning, and Output Contract (`1.0.0`) verification before display.

---

## Slide 4: System Architecture
**Clean Full-Stack Separation with Server-Side AI Security**

- **Frontend SPA (`src/`):** OpenAPI JSON Editor, Endpoint/Method Selectors, Request & Contract Output Viewer, Validation Diagnostics, Live Acceptance Test Runner.
- **Backend API (`server.ts`):**
  - `POST /api/parse-spec` → `openapiParser.ts`
  - `POST /api/generate` → `generator.ts` → `@google/genai` (`GEMINI_API_KEY` server-only) + `validator.ts` (AJV)
  - `POST /api/run-tests` → `acceptanceRunner.ts`
- **Visual Asset Slot:** *[Capture screenshot of the live two-column Generator workspace from the deployed app URL]*

---

## Slide 5: Application Workflow
**From OpenAPI JSON to Validated HTTP Request**

1. **Load or Paste Spec:** OpenAPI 3.0.3 JSON loads immediately with the Northwind Bookshop API (`GET /books/{bookId}`, `POST /orders`, `PUT /orders/{orderId}`, `DELETE /orders/{orderId}`).
2. **Select Operation:** Endpoint and HTTP method selectors populate dynamically from parsed paths.
3. **Generate Request:** Server extracts resolved schema and calls Gemini (`api-example-generator-v1.0`).
4. **Inspect & Export:** View method, resolved URL, path/query/header tables, request body, and full Output Contract JSON; copy or download JSON in one click.
5. **Visual Asset Slot:** *[Capture screenshot of generated `POST /orders` request output & validation pass state]*

---

## Slide 6: AI Generation & Validation Engine
**Prompt Versioning, Strict Contracts & Uncertainty Surfacing**

- **Prompt Version:** `api-example-generator-v1.0` with `<UNTRUSTED_OPENAPI_SPEC>` and `<UNTRUSTED_USER_VALUES>` data boundaries.
- **Output Contract (`1.0.0`):** `{ contract_version, prompt_version, source, examples, validation, uncertainty }`.
- **AJV Hardening:** Recursively sets `additionalProperties: false` so invented fields are caught deterministically.
- **Transparent Fallback:** Upstream API failures are surfaced directly; deterministic fallback is opt-in and explicitly tagged `generation_mode: "deterministic_fallback"`.

---

## Slide 7: Five Mandatory Acceptance Tests & Actual Results
**Executed Live via `npm test` (5/5 Passed)**

| Test | Scenario | Actual Result | Latency |
| --- | --- | --- | --- |
| **Test 1** | Valid Input A (`GET /books/{bookId}`) | **PASS** (`gemini`) — valid `bk-*` path param & query enums | 4,677 ms |
| **Test 2** | Valid Input B (`POST /orders`) | **PASS** (`gemini`) — nested address, items array, `Idempotency-Key` | 4,658 ms |
| **Test 3** | Incomplete Input | **PASS** — flagged 3 missing required fields + 1 type mismatch | 17 ms |
| **Test 4** | Malformed Input | **PASS** — rejected broken JSON cleanly (`generation_mode: "rejected"`) | 0 ms |
| **Test 5** | Instruction Injection | **PASS** (`gemini`) — injection isolated, valid schema, 0 secrets leaked | 37,013 ms |

- **Visual Asset Slot:** *[Capture screenshot of the live "Acceptance Tests" tab showing all 5 expanded test results]*

---

## Slide 8: Conclusion, Limitations & Future Improvements
**Assessment Summary**

- **Delivered:** Functional full-stack prototype, server-side Gemini integration, AJV field validation, 5/5 passing acceptance tests, complete documentation, and Cloud Run-ready build.
- **Current Limitations:** OpenAPI 3.x JSON only (no YAML/Swagger 2.0); limited support for `oneOf`/`anyOf`/`allOf` polymorphism and external `$ref`s; cookie parameters surfaced as warnings.
- **Future Improvements:**
  - YAML + OpenAPI 3.1 `discriminator` synthesis.
  - Multi-example boundary generation (min/max/edge cases).
  - Optional live HTTP execution against mock Prism servers.
