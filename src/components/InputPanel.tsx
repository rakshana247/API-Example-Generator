import { AlertCircle, FileCode2, Play, RotateCcw, Upload } from "lucide-react";
import type { HttpMethod, ParsedEndpoint } from "../../shared/types.ts";

interface InputPanelProps {
  openApiJson: string;
  onOpenApiJsonChange: (value: string) => void;
  endpoints: ParsedEndpoint[];
  selectedEndpoint: string;
  selectedMethod: HttpMethod;
  onSelectEndpoint: (path: string) => void;
  onSelectMethod: (method: HttpMethod) => void;
  onLoadSample: () => void;
  onReset: () => void;
  onGenerate: () => void;
  onLoadMalformedPreset: () => void;
  onLoadInjectionPreset: () => void;
  onValidateIncompletePreset: () => void;
  parseError: { error: string; details?: string } | null;
  specMeta: { title: string; openapiVersion: string; baseUrl: string } | null;
  isLoading: boolean;
}

const ALL_METHODS: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE"];

export function InputPanel({
  openApiJson,
  onOpenApiJsonChange,
  endpoints,
  selectedEndpoint,
  selectedMethod,
  onSelectEndpoint,
  onSelectMethod,
  onLoadSample,
  onReset,
  onGenerate,
  onLoadMalformedPreset,
  onLoadInjectionPreset,
  onValidateIncompletePreset,
  parseError,
  specMeta,
  isLoading,
}: InputPanelProps) {
  const uniquePaths = Array.from(new Set(endpoints.map((e) => e.path)));
  const availableMethodsForPath = endpoints
    .filter((e) => e.path === selectedEndpoint)
    .map((e) => e.method);

  const lineCount = openApiJson ? openApiJson.split("\n").length : 0;

  return (
    <section
      aria-label="OpenAPI Input Configuration"
      className="bg-white border border-slate-200 rounded-lg flex flex-col"
    >
      {/* Section Header */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            OpenAPI Specification Input
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {specMeta
              ? `${specMeta.title} · OpenAPI ${specMeta.openapiVersion} · ${endpoints.length} operations`
              : "Paste an OpenAPI 3.x JSON document or load the sample specification"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            Load Sample Spec
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
            Reset
          </button>
        </div>
      </div>

      {/* Quick Edge-Case Test Scenarios */}
      <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500 font-medium mr-1">Test presets:</span>
        <button
          type="button"
          onClick={onValidateIncompletePreset}
          className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:border-slate-300 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
        >
          Incomplete Payload
        </button>
        <button
          type="button"
          onClick={onLoadMalformedPreset}
          className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:border-slate-300 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
        >
          Malformed JSON
        </button>
        <button
          type="button"
          onClick={onLoadInjectionPreset}
          className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:border-slate-300 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
        >
          Instruction Injection
        </button>
      </div>

      {/* Endpoint & Method Controls */}
      <div className="px-5 py-4 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-5">
          <label
            htmlFor="endpoint-select"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Endpoint Path
          </label>
          <select
            id="endpoint-select"
            value={selectedEndpoint}
            onChange={(e) => onSelectEndpoint(e.target.value)}
            disabled={uniquePaths.length === 0}
            className="w-full h-9 px-3 text-sm font-mono bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-400"
          >
            {uniquePaths.length === 0 ? (
              <option value="">No parsed endpoints</option>
            ) : (
              uniquePaths.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor="method-select"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            HTTP Method
          </label>
          <select
            id="method-select"
            value={selectedMethod}
            onChange={(e) => onSelectMethod(e.target.value as HttpMethod)}
            className="w-full h-9 px-3 text-sm font-mono font-semibold bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          >
            {(availableMethodsForPath.length > 0
              ? availableMethodsForPath
              : ALL_METHODS
            ).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-4">
          <button
            type="button"
            onClick={onGenerate}
            disabled={isLoading || !openApiJson.trim()}
            className="w-full h-9 inline-flex items-center justify-center gap-2 px-4 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isLoading ? "Generating..." : "Generate Request Example"}
          </button>
        </div>
      </div>

      {/* Parse Error Feedback */}
      {parseError && (
        <div
          role="alert"
          className="mx-5 mt-4 p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2.5 text-xs text-red-800"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">{parseError.error}</p>
            {parseError.details && (
              <p className="text-red-700 mt-0.5 font-mono">
                {parseError.details}
              </p>
            )}
          </div>
        </div>
      )}

      {/* OpenAPI JSON Editor */}
      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between mb-2">
          <label
            htmlFor="openapi-editor"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700"
          >
            <FileCode2 className="w-3.5 h-3.5 text-slate-500" />
            OpenAPI 3.x JSON Editor
          </label>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {lineCount} lines · {openApiJson.length.toLocaleString()} chars
          </span>
        </div>
        <textarea
          id="openapi-editor"
          value={openApiJson}
          onChange={(e) => onOpenApiJsonChange(e.target.value)}
          spellCheck={false}
          placeholder="Paste your OpenAPI 3.0.x JSON specification here..."
          className="w-full min-h-[420px] flex-1 p-3.5 text-xs font-mono leading-relaxed text-slate-900 bg-slate-50 border border-slate-200 rounded-md resize-y focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
        />
      </div>
    </section>
  );
}
