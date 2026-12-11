import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  RefreshCw,
} from 'lucide-react';
import type { VerificationReport } from '../../types/tutor';

interface VerificationPanelProps {
  report: VerificationReport;
  onReverify?: () => void;
  isVerifying?: boolean;
}

export const VerificationPanel: React.FC<VerificationPanelProps> = ({
  report,
  onReverify,
  isVerifying = false,
}) => {
  const [expanded, setExpanded] = useState(report.status === 'discrepancy');

  const statusMeta = (() => {
    switch (report.status) {
      case 'verified_symbolic':
        return {
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />,
          label: 'Symbolically Checked (Nerdamer)',
          containerClass:
            'border-emerald-500/25 bg-emerald-500/5 text-emerald-900 dark:text-emerald-200',
          labelClass: 'text-emerald-700 dark:text-emerald-300',
        };
      case 'verified_numeric':
        return {
          icon: <CheckCircle2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />,
          label: 'Numerically Checked (Math.js)',
          containerClass: 'border-sky-500/25 bg-sky-500/5 text-sky-900 dark:text-sky-200',
          labelClass: 'text-sky-700 dark:text-sky-300',
        };
      case 'discrepancy':
        return {
          icon: <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />,
          label: 'Computational Discrepancy Detected',
          containerClass:
            'border-amber-500/35 bg-amber-500/10 text-amber-900 dark:text-amber-200',
          labelClass: 'text-amber-700 dark:text-amber-300',
        };
      case 'unverifiable':
      default:
        return {
          icon: <Info className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />,
          label: 'Not Automatically Verified',
          containerClass:
            'border-slate-200 dark:border-slate-700/80 bg-slate-100/60 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300',
          labelClass: 'text-slate-600 dark:text-slate-300',
        };
    }
  })();

  return (
    <div className={`mt-3 rounded-lg border px-3.5 py-2.5 text-xs ${statusMeta.containerClass}`}>
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer"
        >
          {statusMeta.icon}
          <span className={`font-medium truncate ${statusMeta.labelClass}`}>
            {statusMeta.label}
          </span>
          <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">·</span>
          <span className="text-slate-600 dark:text-slate-300 truncate hidden sm:inline">
            {report.summary}
          </span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {onReverify && (
            <button
              type="button"
              onClick={onReverify}
              disabled={isVerifying}
              title="Re-run independent check"
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700/60 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${isVerifying ? 'animate-spin' : ''}`} />
              <span>Recheck</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? 'Hide verification details' : 'Show verification details'}
            className="p-1 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-2.5 pt-2.5 border-t border-slate-200/80 dark:border-slate-700/60 space-y-2">
          <p className="text-slate-600 dark:text-slate-300 sm:hidden">{report.summary}</p>

          {report.checks.length > 0 && (
            <ul className="space-y-1.5">
              {report.checks.map((check, i) => (
                <li
                  key={`${check.expression}-${i}`}
                  className="rounded bg-white/70 dark:bg-slate-900/60 px-2.5 py-2 border border-slate-200/70 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-800 dark:text-slate-100">
                      {check.label}
                    </span>
                    <span
                      className={`font-mono text-[11px] ${
                        check.passed
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {check.passed ? 'PASS' : 'CHECK'} · {check.method}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-600 dark:text-slate-300 break-all">
                    {check.expression}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {check.details}
                  </p>
                </li>
              ))}
            </ul>
          )}

          {report.limitations && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {report.limitations}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
