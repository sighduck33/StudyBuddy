import React from 'react';
import { Calculator, ImagePlus } from 'lucide-react';
import { MathMarkdown } from '../MathRenderer/MathMarkdown';

interface EmptyWorkspaceProps {
  onSelectPrompt: (prompt: string) => void;
  onTriggerUpload: () => void;
}

const STARTER_PROMPTS = [
  {
    topic: 'Integral Calculus',
    title: 'Evaluate an integral using parts',
    prompt: 'Explain step-by-step how to evaluate $\\int x^2 e^{3x}\\,dx$, and show how to check the result.',
  },
  {
    topic: 'Linear Algebra',
    title: 'Eigenvalues and diagonalizability',
    prompt:
      'Find the eigenvalues and eigenvectors of $A = \\begin{pmatrix} 4 & 1 \\\\ 2 & 3 \\end{pmatrix}$ and explain when a matrix is diagonalizable.',
  },
  {
    topic: 'Differential Equations',
    title: 'Second-order linear ODE',
    prompt:
      'Solve the initial value problem $y\'\' - 4y\' + 4y = 0$ with $y(0) = 1$ and $y\'(0) = 5$, explaining the repeated-root case.',
  },
  {
    topic: 'Formal Proofs',
    title: 'Debug my attempt at a limit proof',
    prompt:
      'I want to prove $\\lim_{x \\to 3} (2x - 1) = 5$ using $\\varepsilon$-$\\delta$. Walk me through how to choose $\\delta$ rather than just giving the final proof.',
  },
];

export const EmptyWorkspace: React.FC<EmptyWorkspaceProps> = ({
  onSelectPrompt,
  onTriggerUpload,
}) => {
  return (
    <div className="flex-1 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-2xl space-y-8">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-sky-700 dark:text-sky-400">
            <Calculator className="w-4 h-4" />
            <span>College Mathematics Tutor</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white text-balance">
            Understand why every mathematical step holds.
          </h1>
          <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
            Ask any undergraduate math question, share your partial work for diagnosis, or upload a photo of a handwritten or textbook problem to verify and solve together.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onTriggerUpload}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:border-sky-500 dark:hover:border-sky-400 text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>Upload Problem Image</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {STARTER_PROMPTS.map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={() => onSelectPrompt(item.prompt)}
              className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] hover:border-sky-500/60 dark:hover:border-sky-400/60 p-4 transition-colors cursor-pointer"
            >
              <div className="text-xs font-medium text-sky-700 dark:text-sky-400 mb-1">
                {item.topic}
              </div>
              <div className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-1.5">
                {item.title}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 pointer-events-none">
                <MathMarkdown content={item.prompt} />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
