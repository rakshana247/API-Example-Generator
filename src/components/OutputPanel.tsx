import { useState } from "react";
import { Check, Copy, Download, Terminal } from "lucide-react";
import type { OutputContract } from "../../shared/types.ts";

interface OutputPanelProps {
  contract: OutputContract | null;
  isLoading: boolean;
  errorMessage: string | null;
  onRetryWithFallback?: () => void;
}

function KeyValueTable({
  title,
  entries,
}: {
  title: string;
  entries: Record<string, unknown>;
}) {
  const keys = Object.keys(entries ?? {});
  return (
    <div className="border-t border-slate-200 pt-4">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-xs font-semibold text-slate-700">{title}</h3>
        <span className="text-xs font-mono tabular-nums text-slate-500">
          {keys.length} {keys.length === 1 ? "item" : "items"}
        </span>
      </div>
      {keys.length === 0 ? (
        <p className="text-xs text-slate-400 italic">None defined for this request.</p>
      ) : (
        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2 px-3 font-medium">Key</th>
                <th className="py-2 px-3 font-medium">Generated Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {keys.map((key) => (
                <tr key={key} className="hover:bg-slate-50/70">
                  <td className="py-2 px-3 font-mono text-slate-800 whitespace-nowrap">
                    {key}
                  </td>
                  <td className="py-2 px-3 font-mono text-slate-700 break-all">
                    {typeof entries[key] === "string"
                      ? entries[key]
                      : JSON.stringify(entries[key])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function OutputPanel({
  contract,
  isLoading,
  errorMessage,
  onRetryWithFallback,
}: OutputPanelProps) {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<"structured" | "contract">(
    "structured"
  );

  const example = contract?.examples[0] ?? null;
  const formattedContract = contract ? JSON.stringify(contract, null, 2) : "";

  const handleCopy = async () => {
    if (!formattedContract) return;
    await navigator.clipboard.writeText(formattedContract);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    if (!formattedContract) return;
    const blob = new Blob([formattedContract], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `api-example-${(example?.method ?? "request").toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Generated HTTP Request Output"
      className="bg-white border border-slate-200 rounded-lg flex flex-col"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Generated Request Output
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {contract
              ? `Contract v${contract.contract_version} · Prompt ${contract.prompt_version} · Mode: ${contract.source.generation_mode}`
              : "Synthesized HTTP request details and structured output contract"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md border border-slate-200">
            <button
              type="button"
              onClick={() => setActiveTab("structured")}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === "structured"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Request View
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("contract")}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === "contract"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Contract JSON
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            disabled={!contract}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500" />
                Copy JSON
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            disabled={!contract}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            Download
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-5 flex-1">
        {isLoading ? (
          <div className="space-y-4 animate-pulse" aria-busy="true">
            <div className="h-11 bg-slate-100 rounded-md" />
            <div className="h-24 bg-slate-100 rounded-md" />
            <div className="h-36 bg-slate-100 rounded-md" />
          </div>
        ) : errorMessage ? (
          <div className="p-4 bg-red-50 border border-red-200 rounded-md text-xs text-red-900 space-y-3">
            <p className="font-semibold">Generation Request Failed</p>
            <p className="font-mono text-red-800">{errorMessage}</p>
            {onRetryWithFallback && (
              <button
                type="button"
                onClick={onRetryWithFallback}
                className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-red-300 rounded hover:bg-red-50 transition-colors cursor-pointer"
              >
                Run Deterministic Schema Fallback
              </button>
            )}
          </div>
        ) : !contract ? (
          <div className="py-16 text-center text-slate-500">
            <Terminal className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-700">
              No request example generated yet
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Select an endpoint and HTTP method on the left, then click Generate Request Example.
            </p>
          </div>
        ) : activeTab === "contract" ? (
          <div>
            <pre className="p-4 bg-slate-900 text-slate-100 rounded-md text-xs font-mono leading-relaxed overflow-x-auto max-h-[540px] overflow-y-auto">
              {formattedContract}
            </pre>
          </div>
        ) : !example ? (
          <div className="py-12 text-center text-slate-600 text-xs space-y-2">
            <p className="font-semibold text-slate-900">
              Generation rejected — no request example emitted
            </p>
            <p>
              Inspect the Validation Panel below for parse, schema, or API diagnostics.
            </p>
            {contract.validation.errors.some((e) => e.field === "gemini_api") &&
              onRetryWithFallback && (
                <button
                  type="button"
                  onClick={onRetryWithFallback}
                  className="mt-2 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 border border-slate-300 rounded hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Run Transparent Deterministic Fallback
                </button>
              )}
          </div>
        ) : (
          <div className="space-y-4">
            {contract.source.generation_mode === "deterministic_fallback" &&
              contract.source.fallback_reason !== "Direct candidate validation" && (
                <div
                  role="status"
                  className="p-3 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-900"
                >
                  <p className="font-semibold">
                    Deterministic Schema Fallback Active (Not AI-Synthesized)
                  </p>
                  <p className="mt-0.5 text-amber-800">
                    {contract.source.fallback_reason ??
                      "Gemini API was unavailable."}
                  </p>
                </div>
              )}

            {/* Method + URL bar */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md flex items-center gap-3 overflow-x-auto">
              <span className="text-xs font-mono font-bold text-blue-700 shrink-0">
                {example.method}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                |
              </span>
              <code className="text-xs font-mono text-slate-900 break-all">
                {example.url}
              </code>
            </div>

            {example.notes && (
              <p className="text-xs text-slate-600">{example.notes}</p>
            )}

            <KeyValueTable
              title="Path Parameters"
              entries={example.path_params}
            />
            <KeyValueTable
              title="Query Parameters"
              entries={example.query_params}
            />
            <KeyValueTable title="Headers" entries={example.headers} />

            {/* Request Body */}
            <div className="border-t border-slate-200 pt-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-slate-700">
                  Request Body
                </h3>
                <span className="text-xs font-mono text-slate-500">
                  {example.request_body !== null &&
                  example.request_body !== undefined
                    ? "application/json"
                    : "empty"}
                </span>
              </div>
              {example.request_body !== null &&
              example.request_body !== undefined ? (
                <pre className="p-3.5 bg-slate-900 text-slate-100 rounded-md text-xs font-mono leading-relaxed overflow-x-auto max-h-[280px] overflow-y-auto">
                  {JSON.stringify(example.request_body, null, 2)}
                </pre>
              ) : (
                <p className="text-xs text-slate-400 italic">
                  No request body for this HTTP operation.
                </p>
              )}
            </div>

            {/* Formatted Output Contract JSON Preview */}
            <div className="border-t border-slate-200 pt-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-slate-700">
                  Formatted JSON Response (Contract v{contract.contract_version})
                </h3>
              </div>
              <pre className="p-3.5 bg-slate-900 text-slate-100 rounded-md text-xs font-mono leading-relaxed overflow-x-auto max-h-[260px] overflow-y-auto">
                {formattedContract}
              </pre>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
