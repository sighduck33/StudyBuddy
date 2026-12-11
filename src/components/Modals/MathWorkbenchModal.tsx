import React, { useState } from 'react';
import { Calculator, Loader2, X } from 'lucide-react';
import { verifyMathExpression } from '../../services/tutorApi';
import { VerificationPanel } from '../Message/VerificationPanel';
import type { VerificationReport } from '../../types/tutor';

interface MathWorkbenchModalProps {
  onClose: () => void;
}

type WorkbenchOp = 'evaluate' | 'equivalence' | 'derivative' | 'integral';

export const MathWorkbenchModal: React.FC<MathWorkbenchModalProps> = ({ onClose }) => {
  const [operation, setOperation] = useState<WorkbenchOp>('equivalence');
  const [expression, setExpression] = useState('(x + 1)^2');
  const [expected, setExpected] = useState('x^2 + 2*x + 1');
  const [variable, setVariable] = useState('x');
  const [isRunning, setIsRunning] = useState(false);
  const [report, setReport] = useState<VerificationReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expression.trim()) return;
    setIsRunning(true);
    setError(null);
    try {
      const res = await verifyMathExpression({
        operation,
        expression: expression.trim(),
        expected: operation === 'evaluate' ? undefined : expected.trim(),
        variable: variable.trim() || 'x',
      });
      setReport(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workbench-title"
    >
      <div className="w-full max-w-xl rounded-xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h2
              id="workbench-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-white"
            >
              Computational Verification Workbench
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close workbench"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleRun} className="p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-900">
            {(
              [
                ['equivalence', 'Equivalence'],
                ['derivative', 'Derivative'],
                ['integral', 'Antiderivative'],
                ['evaluate', 'Evaluate'],
              ] as const
            ).map(([op, label]) => (
              <button
                key={op}
                type="button"
                onClick={() => {
                  setOperation(op);
                  setReport(null);
                }}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  operation === op
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="wb-expr"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                {operation === 'equivalence'
                  ? 'Left-hand expression'
                  : operation === 'derivative'
                  ? 'Original function f(x)'
                  : operation === 'integral'
                  ? 'Integrand f(x)'
                  : 'Expression to evaluate'}
              </label>
              <input
                id="wb-expr"
                type="text"
                value={expression}
                onChange={(e) => setExpression(e.target.value)}
                placeholder="e.g. x^2 * exp(3*x)"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
              />
            </div>

            {operation !== 'evaluate' && (
              <div>
                <label
                  htmlFor="wb-expected"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  {operation === 'equivalence'
                    ? 'Right-hand expression'
                    : operation === 'derivative'
                    ? "Claimed derivative f'(x)"
                    : 'Claimed antiderivative F(x)'}
                </label>
                <input
                  id="wb-expected"
                  type="text"
                  value={expected}
                  onChange={(e) => setExpected(e.target.value)}
                  placeholder="e.g. x^2 + 2*x + 1"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </div>
            )}

            {operation !== 'evaluate' && (
              <div className="w-32">
                <label
                  htmlFor="wb-var"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Variable
                </label>
                <input
                  id="wb-var"
                  type="text"
                  value={variable}
                  onChange={(e) => setVariable(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {report && <VerificationPanel report={report} />}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={isRunning || !expression.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
            >
              {isRunning && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Run Check (Nerdamer / Math.js)</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
