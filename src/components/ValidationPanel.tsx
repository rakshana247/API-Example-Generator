import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import type { OutputContract } from "../../shared/types.ts";

interface ValidationPanelProps {
  contract: OutputContract | null;
}

export function ValidationPanel({ contract }: ValidationPanelProps) {
  if (!contract) {
    return (
      <section
        aria-label="Schema Validation Report"
        className="bg-white border border-slate-200 rounded-lg p-5"
      >
        <h2 className="text-base font-semibold text-slate-900">
          Schema & Contract Validation
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Validation checks for required fields, JSON Schema types, enums, and prompt uncertainty will appear here after generation.
        </p>
      </section>
    );
  }

  const { validation, uncertainty } = contract;

  return (
    <section
      aria-label="Schema Validation Report"
      className="bg-white border border-slate-200 rounded-lg"
    >
      {/* Status Summary Bar */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {validation.valid ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <XCircle className="w-5 h-5 text-red-600 shrink-0" />
          )}
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Validation Status:{" "}
              <span
                className={
                  validation.valid ? "text-emerald-700" : "text-red-700"
                }
              >
                {validation.valid ? "Valid" : "Invalid"}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              {validation.errors.length} errors ·{" "}
              {validation.missing_required_fields.length} missing required ·{" "}
              {validation.incorrect_data_types.length} type mismatches ·{" "}
              {validation.warnings.length} warnings
            </p>
          </div>
        </div>

        <div className="text-xs text-slate-500 font-mono">
          AJV JSON Schema + Output Contract v{contract.contract_version}
        </div>
      </div>

      {/* Detailed Sections */}
      <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Missing Required & Type Mismatches */}
        <div className="space-y-4">
          <div>
            <h3 className="text-xs font-semibold text-slate-700 mb-2">
              Missing Required Fields
            </h3>
            {validation.missing_required_fields.length === 0 ? (
              <p className="text-xs text-slate-500">
                All required parameters and body properties are present.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {validation.missing_required_fields.map((field) => (
                  <li
                    key={field}
                    className="p-2 bg-red-50 border border-red-200 rounded text-xs font-mono text-red-800"
                  >
                    {field}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h3 className="text-xs font-semibold text-slate-700 mb-2">
              Incorrect Data Types
            </h3>
            {validation.incorrect_data_types.length === 0 ? (
              <p className="text-xs text-slate-500">
                No data type mismatches detected.
              </p>
            ) : (
              <ul className="space-y-2">
                {validation.incorrect_data_types.map((issue, idx) => (
                  <li
                    key={`${issue.field}-${idx}`}
                    className="p-2.5 bg-red-50 border border-red-200 rounded text-xs text-red-900"
                  >
                    <p className="font-mono font-semibold">{issue.field}</p>
                    <p className="mt-0.5 text-red-800">{issue.message}</p>
                    {(issue.expected || issue.received) && (
                      <p className="mt-1 font-mono text-red-700">
                        expected: {issue.expected ?? "-"} · received:{" "}
                        {issue.received ?? "-"}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* All Validation Errors, Warnings & Uncertainty */}
        <div className="space-y-4">
          <div>
            <h3 className="text-xs font-semibold text-slate-700 mb-2">
              Validation Errors
            </h3>
            {validation.errors.length === 0 ? (
              <p className="text-xs text-slate-500">
                Zero validation errors reported.
              </p>
            ) : (
              <ul className="space-y-2">
                {validation.errors.map((err, idx) => (
                  <li
                    key={`${err.field}-${idx}`}
                    className="p-2.5 bg-red-50 border border-red-200 rounded text-xs text-red-900 flex items-start gap-2"
                  >
                    <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-mono font-semibold">
                        {err.field} ({err.category})
                      </p>
                      <p className="text-red-800 mt-0.5">{err.message}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h3 className="text-xs font-semibold text-slate-700 mb-2">
              Warnings & Uncertainty
            </h3>
            {validation.warnings.length === 0 && uncertainty.length === 0 ? (
              <p className="text-xs text-slate-500">
                No warnings or schema uncertainties reported.
              </p>
            ) : (
              <ul className="space-y-2">
                {validation.warnings.map((warn, idx) => (
                  <li
                    key={`warn-${idx}`}
                    className="p-2.5 bg-amber-50 border border-amber-200 rounded text-xs text-amber-900 flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-mono font-semibold">{warn.field}</p>
                      <p className="mt-0.5">{warn.message}</p>
                    </div>
                  </li>
                ))}
                {uncertainty.map((item, idx) => (
                  <li
                    key={`unc-${idx}`}
                    className="p-2.5 bg-slate-50 border border-slate-200 rounded text-xs text-slate-700 flex items-start gap-2"
                  >
                    <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
