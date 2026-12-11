import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Globe,
  ImagePlus,
  Send,
  Square,
  X,
} from 'lucide-react';
import type { ImageAttachment } from '../../types/tutor';

interface ChatComposerProps {
  isStreaming: boolean;
  enableWebSearch: boolean;
  onToggleWebSearch: () => void;
  attachedImage: ImageAttachment | null;
  onRemoveAttachment: () => void;
  onSelectImageFile: (file: File) => void;
  onSend: (text: string) => void;
  onStop: () => void;
  validationError: string | null;
  onClearValidationError: () => void;
}

export const ChatComposer: React.FC<ChatComposerProps> = ({
  isStreaming,
  enableWebSearch,
  onToggleWebSearch,
  attachedImage,
  onRemoveAttachment,
  onSelectImageFile,
  onSend,
  onStop,
  validationError,
  onClearValidationError,
}) => {
  const [input, setInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isStreaming) return;
    if (!input.trim() && !attachedImage) return;

    onSend(input);
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (validationError) onClearValidationError();
    setInput(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          onSelectImageFile(file);
          return;
        }
      }
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onSelectImageFile(file);
    }
  };

  const canSend = (input.trim().length > 0 || Boolean(attachedImage)) && !isStreaming;

  return (
    <div className="w-full max-w-3xl mx-auto px-4 pb-4 pt-2">
      {validationError && (
        <div
          role="alert"
          className="mb-2.5 flex items-center justify-between gap-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-700 dark:text-red-300"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{validationError}</span>
          </div>
          <button
            type="button"
            onClick={onClearValidationError}
            aria-label="Dismiss error"
            className="p-0.5 hover:opacity-75 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border transition-colors bg-white dark:bg-[#131C31] ${
          isDragging
            ? 'border-sky-500 ring-2 ring-sky-500/20'
            : 'border-slate-300 dark:border-slate-700/90 focus-within:border-sky-500 dark:focus-within:border-sky-400'
        }`}
      >
        {attachedImage && (
          <div className="px-3.5 pt-3 pb-2 border-b border-slate-200 dark:border-slate-800 flex items-start gap-3">
            <img
              src={attachedImage.dataUrl}
              alt={attachedImage.name}
              className="w-14 h-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-white dark:bg-slate-900"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                Confirmed image attached · {attachedImage.name}
              </div>
              {attachedImage.confirmedProblemText && (
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 font-mono">
                  {attachedImage.confirmedProblemText}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onRemoveAttachment}
              aria-label="Remove attached image"
              className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <textarea
          ref={textareaRef}
          rows={1}
          value={input}
          onChange={handleTextChange}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={
            attachedImage
              ? 'Add a question or click Send to solve the confirmed problem…'
              : 'Ask a math question, share your attempt, or drop/paste an equation image…'
          }
          className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
        />

        <div className="flex items-center justify-between gap-2 px-3 pb-2.5 pt-1">
          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onSelectImageFile(file);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isStreaming}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>Upload Problem</span>
            </button>

            <button
              type="button"
              onClick={onToggleWebSearch}
              aria-pressed={enableWebSearch}
              title="Optionally ground conceptual explanations with Google Search educational references"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                enableWebSearch
                  ? 'bg-sky-600/15 text-sky-700 dark:text-sky-300 border border-sky-500/30'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Web Research</span>
              <span className="sm:hidden">Web</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {isStreaming ? (
              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-800 dark:bg-slate-700 hover:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!canSend}
                aria-label="Send message"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
};
