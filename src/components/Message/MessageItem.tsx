import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import { MathMarkdown } from '../MathRenderer/MathMarkdown';
import { VerificationPanel } from './VerificationPanel';
import { verifyMathExpression } from '../../services/tutorApi';
import type { ChatMessage, VerificationReport } from '../../types/tutor';

interface MessageItemProps {
  message: ChatMessage;
  onRetry?: (assistantMessageId: string) => void;
  onUpdateVerification?: (assistantMessageId: string, report: VerificationReport) => void;
}

export const MessageItem: React.FC<MessageItemProps> = ({
  message,
  onRetry,
  onUpdateVerification,
}) => {
  const [copied, setCopied] = useState(false);
  const [isReverifying, setIsReverifying] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleReverify = async () => {
    if (!message.content.trim() || isReverifying) return;
    setIsReverifying(true);
    try {
      const report = await verifyMathExpression({
        operation: 'auto',
        expression: '',
        responseText: message.content,
      });
      onUpdateVerification?.(message.id, report);
    } catch {
      // Keep existing verification report if request fails
    } finally {
      setIsReverifying(false);
    }
  };

  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] sm:max-w-[78%] rounded-2xl bg-sky-600/10 dark:bg-sky-500/15 border border-sky-600/20 dark:border-sky-400/25 px-4 py-3 text-slate-900 dark:text-slate-100">
          {message.attachment && (
            <div className="mb-2.5 space-y-2">
              {message.attachment.dataUrl ? (
                <img
                  src={message.attachment.dataUrl}
                  alt={message.attachment.name || 'Uploaded math problem'}
                  className="max-h-56 w-auto rounded-lg border border-slate-200 dark:border-slate-700 object-contain bg-white dark:bg-slate-900"
                />
              ) : (
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  Attached image: {message.attachment.name}
                </div>
              )}
              {message.attachment.confirmedProblemText && (
                <div className="rounded-lg bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/70 px-3 py-2 text-xs">
                  <div className="font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Confirmed problem text
                  </div>
                  <MathMarkdown content={message.attachment.confirmedProblemText} />
                </div>
              )}
            </div>
          )}

          {message.content && (
            <div className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">
              {message.content}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <article className="group flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="font-display text-xs font-semibold tracking-wide text-sky-700 dark:text-sky-400">
          StudyBuddy Tutor
        </span>

        {!message.isStreaming && message.content && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copied ? 'Copied' : 'Copy answer'}</span>
          </button>
        )}
      </div>

      <div className="rounded-xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 px-5 py-4">
        {message.isStreaming && !message.content ? (
          <div className="flex items-center gap-2.5 text-sm text-slate-500 dark:text-slate-400 py-1">
            <span className="inline-block w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
            <span>Working through the mathematics…</span>
          </div>
        ) : (
          message.content && <MathMarkdown content={message.content} />
        )}

        {message.isStreaming && message.content && (
          <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-sky-500 animate-pulse" />
            <span>Streaming derivation…</span>
          </div>
        )}

        {message.error && (
          <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-3 text-sm text-red-700 dark:text-red-300 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{message.error}</span>
            </div>
            {onRetry && (
              <button
                type="button"
                onClick={() => onRetry(message.id)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-600 hover:bg-red-500 text-white text-xs font-medium shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        {message.groundingUnavailableReason && (
          <div className="mt-3 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
            {message.groundingUnavailableReason}
          </div>
        )}

        {!message.isStreaming && message.verification && (
          <VerificationPanel
            report={message.verification}
            onReverify={handleReverify}
            isVerifying={isReverifying}
          />
        )}

        {!message.isStreaming &&
          message.groundingSources &&
          message.groundingSources.length > 0 && (
            <div className="mt-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                <BookOpen className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>Web Research References (Separate from Computational Verification)</span>
              </div>
              <ul className="space-y-1">
                {message.groundingSources.map((src) => (
                  <li key={src.uri}>
                    <a
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-sky-600 dark:text-sky-400 hover:underline break-all"
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <span>{src.title}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
      </div>
    </article>
  );
};
