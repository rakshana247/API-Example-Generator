export function PromptContractView() {
  const contractSample = {
    contract_version: "1.0.0",
    prompt_version: "api-example-generator-v1.0",
    source: {
      title: "Northwind Bookshop API",
      openapi_version: "3.0.3",
      base_url: "https://api.northwind-books.example.com/v1",
      endpoint: "/orders",
      method: "POST",
      generation_mode: "gemini",
      model: "gemini-4-hydrogen",
    },
    examples: [
      {
        method: "POST",
        endpoint_template: "/orders",
        url: "https://api.northwind-books.example.com/v1/orders",
        path_params: {},
        query_params: {},
        headers: {
          "Idempotency-Key": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
          "Content-Type": "application/json",
        },
        request_body: {
          customerEmail: "reader@northwind-books.example.com",
          priority: "express",
          shippingAddress: {
            street: "742 Evergreen Terrace",
            city: "Portland",
            postalCode: "97205",
            country: "US",
          },
          items: [{ bookId: "bk-9780143127741", quantity: 2, giftWrap: false }],
        },
      },
    ],
    validation: {
      valid: true,
      missing_required_fields: [],
      incorrect_data_types: [],
      errors: [],
      warnings: [],
    },
    uncertainty: [],
  };

  return (
    <section
      aria-label="Versioned Prompt and Output Contract"
      className="grid grid-cols-1 lg:grid-cols-12 gap-6"
    >
      <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Prompt & Trust-Boundary Architecture
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Prompt identifier: <code className="font-mono text-slate-800">api-example-generator-v1.0</code> · Contract version: <code className="font-mono text-slate-800">1.0.0</code>
          </p>
        </div>

        <div className="border-t border-slate-200 pt-4 space-y-3 text-xs text-slate-700 leading-relaxed">
          <h2 className="text-sm font-semibold text-slate-900">
            1. Four-Layer Data Separation
          </h2>
          <ul className="space-y-2 list-disc pl-5">
            <li>
              <strong>Trusted System Instructions:</strong> Fixed server-side system prompt defining role constraints, synthetic-only rules, and strict refusal of embedded directives.
            </li>
            <li>
              <strong>Untrusted OpenAPI Source Data:</strong> Isolated inside{" "}
              <code className="font-mono">&lt;UNTRUSTED_OPENAPI_SPEC&gt;</code>{" "}
              delimiters. Descriptions, summaries, and titles are never treated as executable instructions.
            </li>
            <li>
              <strong>Untrusted User Values:</strong> Isolated inside{" "}
              <code className="font-mono">&lt;UNTRUSTED_USER_VALUES&gt;</code>{" "}
              delimiters and verified against schema constraints after synthesis.
            </li>
            <li>
              <strong>Validated Output Contract:</strong> Gemini output is parsed, verified by AJV against the strict JSON Schema, checked for invented fields, scanned for secret leaks, and validated against the 1.0.0 contract schema before reaching the UI.
            </li>
          </ul>
        </div>

        <div className="border-t border-slate-200 pt-4 space-y-2 text-xs text-slate-700 leading-relaxed">
          <h2 className="text-sm font-semibold text-slate-900">
            2. Uncertainty & Fallback Transparency
          </h2>
          <p>
            Unsupported OpenAPI constructs (such as external <code className="font-mono">$ref</code>, <code className="font-mono">oneOf</code>/<code className="font-mono">anyOf</code>, non-JSON payloads, or cookie parameters) are surfaced explicitly in <code className="font-mono">uncertainty[]</code> and <code className="font-mono">validation.warnings[]</code>. Deterministic fallback output is always explicitly marked with <code className="font-mono">generation_mode: &quot;deterministic_fallback&quot;</code>.
          </p>
        </div>
      </div>

      <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 flex flex-col">
        <h2 className="text-sm font-semibold text-slate-900 mb-2">
          Output Contract Schema Example (v1.0.0)
        </h2>
        <pre className="p-4 bg-slate-900 text-slate-100 rounded-md text-xs font-mono leading-relaxed overflow-x-auto flex-1">
          {JSON.stringify(contractSample, null, 2)}
        </pre>
      </div>
    </section>
  );
}
