import { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, Play, XCircle } from "lucide-react";
import type { AcceptanceTestResult } from "../../shared/types.ts";

interface AcceptanceTestsViewProps {
  results: AcceptanceTestResult[] | null;
  isRunning: boolean;
  error: string | null;
  onRunTests: () => void;
}

export function AcceptanceTestsView({
  results,
  isRunning,
  error,
  onRunTests,
}: AcceptanceTestsViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const passedCount = results ? results.filter((r) => r.passed).length : 0;

  return (
    <section
      aria-label="Mandatory Acceptance Test Suite"
      className="bg-white border border-slate-200 rounded-lg"
    >
      <div className="px-6 py-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Five Mandatory Acceptance Tests
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Executes live requests through the server-side OpenAPI parser, Gemini generation engine, and AJV validator.
          </p>
        </div>

        <div className="flex items-center gap-4">
          {results && (
            <span className="text-xs font-mono tabular-nums text-slate-700">
              {passedCount}/{results.length} passed
            </span>
          )}
          <button
            type="button"
            onClick={onRunTests}
            disabled={isRunning}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:bg-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isRunning ? "Running Suite..." : "Run Acceptance Suite"}
          </button>
        </div>
      </div>

      <div className="p-6">
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-xs text-red-800 font-mono">
            {error}
          </div>
        )}

        {isRunning ? (
          <div className="space-y-3 animate-pulse">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-16 bg-slate-100 rounded-md" />
            ))}
          </div>
        ) : !results ? (
          <div className="py-14 text-center">
            <p className="text-sm font-medium text-slate-800">
              Acceptance suite has not been run in this session
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Click Run Acceptance Suite to execute Valid Input A, Valid Input B, Incomplete Input, Malformed Input, and Instruction-Injection tests against the live backend.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
            {results.map((test) => {
              const isExpanded = expandedId === test.id;
              return (
                <div key={test.id} className="bg-white">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId(isExpanded ? null : test.id)
                    }
                    className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {test.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900">
                          {test.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {test.actualSummary}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <span
                        className={`text-xs font-mono font-semibold ${
                          test.passed ? "text-emerald-700" : "text-red-700"
                        }`}
                      >
                        {test.passed ? "PASS" : "FAIL"}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-slate-500">
                        {test.durationMs} ms
                      </span>
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-2 border-t border-slate-100 bg-slate-50 space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="font-semibold text-slate-700">
                            Test Objective:
                          </span>
                          <p className="text-slate-600 mt-0.5">
                            {test.description}
                          </p>
                        </div>
                        <div>
                          <span className="font-semibold text-slate-700">
                            Expected Outcome:
                          </span>
                          <p className="text-slate-600 mt-0.5">
                            {test.expectedSummary}
                          </p>
                        </div>
                      </div>

                      {test.error && (
                        <p className="text-xs font-mono text-red-700 bg-red-50 border border-red-200 rounded p-2">
                          {test.error}
                        </p>
                      )}

                      {test.contract && (
                        <div>
                          <p className="text-xs font-semibold text-slate-700 mb-1.5">
                            Returned Output Contract
                          </p>
                          <pre className="p-3 bg-slate-900 text-slate-100 rounded text-xs font-mono overflow-x-auto max-h-72 overflow-y-auto">
                            {JSON.stringify(test.contract, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
