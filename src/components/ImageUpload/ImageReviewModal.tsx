import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Eye, Loader2, X } from 'lucide-react';
import { MathMarkdown } from '../MathRenderer/MathMarkdown';
import type { ImageInterpretationResult } from '../../types/tutor';

interface ImageReviewModalProps {
  imageName: string;
  imageDataUrl: string;
  isInterpreting: boolean;
  interpretation: ImageInterpretationResult | null;
  error: string | null;
  onCancel: () => void;
  onConfirm: (confirmedProblemText: string) => void;
}

export const ImageReviewModal: React.FC<ImageReviewModalProps> = ({
  imageName,
  imageDataUrl,
  isInterpreting,
  interpretation,
  error,
  onCancel,
  onConfirm,
}) => {
  const [editedText, setEditedText] = useState('');

  useEffect(() => {
    if (interpretation?.problemText) {
      setEditedText(interpretation.problemText);
    } else {
      setEditedText('');
    }
  }, [interpretation]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="image-review-title"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="image-review-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-white"
            >
              Review Extracted Mathematical Problem
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-md">
              {imageName} · Confirm signs, exponents, fractions, and limits before solving
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel image review"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left: Uploaded Image */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Uploaded Image
            </span>
            <div className="flex-1 min-h-[220px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-center p-3">
              <img
                src={imageDataUrl}
                alt={imageName}
                className="max-h-[380px] w-auto object-contain rounded"
              />
            </div>
          </div>

          {/* Right: Interpretation & Editable Confirmation */}
          <div className="flex flex-col gap-3">
            {isInterpreting ? (
              <div className="flex-1 min-h-[220px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex flex-col items-center justify-center gap-3 p-6 text-center">
                <Loader2 className="w-6 h-6 text-sky-500 animate-spin" />
                <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Reading mathematical notation from image…
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                  Checking symbols, exponents, fractions, and handwriting before solving.
                </p>
              </div>
            ) : error ? (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300 space-y-2">
                <div className="flex items-center gap-2 font-medium">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Could Not Interpret Image</span>
                </div>
                <p className="text-xs leading-relaxed">{error}</p>
              </div>
            ) : (
              <>
                {interpretation && !interpretation.readable && (
                  <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Image Unclear or Unreadable</span>
                    </div>
                    <p>
                      {interpretation.notes ||
                        'The mathematical text in this image could not be read reliably. You can type or edit the problem manually below, or cancel and upload a clearer photo.'}
                    </p>
                  </div>
                )}

                {interpretation?.detectedTopics && interpretation.detectedTopics.length > 0 && (
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Detected topics:{' '}
                    </span>
                    {interpretation.detectedTopics.join(' · ')}
                  </div>
                )}

                {interpretation?.uncertainties && interpretation.uncertainties.length > 0 && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Please verify uncertain portions:</span>
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {interpretation.uncertainties.map((u, idx) => (
                        <li key={idx}>{u}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {interpretation?.notes && interpretation.readable && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {interpretation.notes}
                  </p>
                )}

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="confirmed-math-input"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Editable Transcription (LaTeX $...$ supported)
                  </label>
                  <textarea
                    id="confirmed-math-input"
                    rows={4}
                    value={editedText}
                    onChange={(e) => setEditedText(e.target.value)}
                    placeholder="Edit or type the mathematical problem here…"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                    <Eye className="w-3.5 h-3.5" />
                    <span>Rendered Preview</span>
                  </div>
                  <div className="min-h-[84px] max-h-44 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2.5">
                    {editedText.trim() ? (
                      <MathMarkdown content={editedText} />
                    ) : (
                      <span className="text-xs text-slate-400">
                        Preview will appear here…
                      </span>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isInterpreting || !editedText.trim()}
            onClick={() => onConfirm(editedText.trim())}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Confirm & Attach Problem</span>
          </button>
        </div>
      </div>
    </div>
  );
};
