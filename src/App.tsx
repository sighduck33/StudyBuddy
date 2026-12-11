import React, { useEffect, useRef, useState } from 'react';
import { Calculator, Menu, Moon, Sun } from 'lucide-react';
import { ConversationSidebar } from './components/Sidebar/ConversationSidebar';
import { EmptyWorkspace } from './components/Chat/EmptyWorkspace';
import { MessageItem } from './components/Message/MessageItem';
import { ChatComposer } from './components/Input/ChatComposer';
import { ImageReviewModal } from './components/ImageUpload/ImageReviewModal';
import { MathWorkbenchModal } from './components/Modals/MathWorkbenchModal';
import { ConfirmClearModal } from './components/Modals/ConfirmClearModal';
import { useConversations } from './hooks/useConversations';
import { loadSavedTheme, saveTheme, type ThemeMode } from './services/storageService';
import { interpretProblemImage, TutorApiError } from './services/tutorApi';
import { readFileAsDataUrl, validateImageFile } from './utils/imageValidation';
import type { ImageAttachment, ImageInterpretationResult } from './types/tutor';

interface PendingImageReview {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
  isInterpreting: boolean;
  interpretation: ImageInterpretationResult | null;
  error: string | null;
}

export function App() {
  const {
    conversations,
    activeConversation,
    isStreaming,
    startNewConversation,
    selectConversation,
    renameConversation,
    deleteConversation,
    clearAllConversations,
    sendMessage,
    stopStreaming,
    updateAssistantMessage,
  } = useConversations();

  const [theme, setTheme] = useState<ThemeMode>(() => loadSavedTheme());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [enableWebSearch, setEnableWebSearch] = useState(false);
  const [attachedImage, setAttachedImage] = useState<ImageAttachment | null>(null);
  const [pendingReview, setPendingReview] = useState<PendingImageReview | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showWorkbench, setShowWorkbench] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const quickUploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeConversation?.messages.length, isStreaming]);

  const handleSelectImageFile = async (file: File) => {
    setValidationError(null);
    const check = validateImageFile(file);
    if (!check.valid) {
      setValidationError(check.error);
      return;
    }

    let dataUrl: string;
    try {
      dataUrl = await readFileAsDataUrl(file);
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Unable to read the selected image file.'
      );
      return;
    }

    const reviewId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    setPendingReview({
      id: reviewId,
      name: file.name,
      mimeType: file.type,
      size: file.size,
      dataUrl,
      isInterpreting: true,
      interpretation: null,
      error: null,
    });

    try {
      const interpretation = await interpretProblemImage(dataUrl, file.type);
      setPendingReview((prev) =>
        prev && prev.id === reviewId
          ? { ...prev, isInterpreting: false, interpretation }
          : prev
      );
    } catch (err) {
      const message =
        err instanceof TutorApiError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Failed to interpret image.';
      setPendingReview((prev) =>
        prev && prev.id === reviewId ? { ...prev, isInterpreting: false, error: message } : prev
      );
    }
  };

  const handleConfirmReviewedImage = (confirmedProblemText: string) => {
    if (!pendingReview) return;
    setAttachedImage({
      id: pendingReview.id,
      name: pendingReview.name,
      mimeType: pendingReview.mimeType,
      size: pendingReview.size,
      dataUrl: pendingReview.dataUrl,
      confirmedProblemText,
    });
    setPendingReview(null);
  };

  const handleSend = (text: string) => {
    const attachmentToSend = attachedImage ?? undefined;
    setAttachedImage(null);
    void sendMessage(text, {
      attachment: attachmentToSend,
      enableWebSearch,
    });
  };

  const handleRetry = (assistantId: string) => {
    void sendMessage('', {
      enableWebSearch,
      retryAssistantId: assistantId,
    });
  };

  const messages = activeConversation?.messages ?? [];

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-slate-50 text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
      <ConversationSidebar
        conversations={conversations}
        activeId={activeConversation?.id ?? ''}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelect={selectConversation}
        onNew={startNewConversation}
        onRename={renameConversation}
        onDelete={deleteConversation}
        onRequestClearAll={() => setShowClearConfirm(true)}
      />

      <div className="flex-1 min-w-0 flex flex-col h-full">
        <header className="h-14 shrink-0 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800/90 bg-white/80 dark:bg-[#0B1120]/90 backdrop-blur-xs flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open conversations menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
              {activeConversation?.title || 'New Math Session'}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowWorkbench(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Calculator className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span className="hidden sm:inline">Verify Workbench</span>
              <span className="sm:hidden">Verify</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          {messages.length === 0 ? (
            <EmptyWorkspace
              onSelectPrompt={(prompt) => handleSend(prompt)}
              onTriggerUpload={() => quickUploadInputRef.current?.click()}
            />
          ) : (
            <div className="w-full max-w-3xl mx-auto px-4 py-6 space-y-6">
              {messages.map((msg) => (
                <MessageItem
                  key={msg.id}
                  message={msg}
                  onRetry={handleRetry}
                  onUpdateVerification={(assistantId, report) => {
                    if (!activeConversation) return;
                    updateAssistantMessage(activeConversation.id, assistantId, (prev) => ({
                      ...prev,
                      verification: report,
                    }));
                  }}
                />
              ))}
              <div ref={messagesEndRef} className="h-2" />
            </div>
          )}
        </main>

        <footer className="shrink-0 border-t border-slate-200/80 dark:border-slate-800/80 bg-slate-50/95 dark:bg-[#0B1120]/95">
          <ChatComposer
            isStreaming={isStreaming}
            enableWebSearch={enableWebSearch}
            onToggleWebSearch={() => setEnableWebSearch((v) => !v)}
            attachedImage={attachedImage}
            onRemoveAttachment={() => setAttachedImage(null)}
            onSelectImageFile={handleSelectImageFile}
            onSend={handleSend}
            onStop={stopStreaming}
            validationError={validationError}
            onClearValidationError={() => setValidationError(null)}
          />
        </footer>
      </div>

      <input
        ref={quickUploadInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleSelectImageFile(file);
          e.target.value = '';
        }}
      />

      {pendingReview && (
        <ImageReviewModal
          imageName={pendingReview.name}
          imageDataUrl={pendingReview.dataUrl}
          isInterpreting={pendingReview.isInterpreting}
          interpretation={pendingReview.interpretation}
          error={pendingReview.error}
          onCancel={() => setPendingReview(null)}
          onConfirm={handleConfirmReviewedImage}
        />
      )}

      {showWorkbench && <MathWorkbenchModal onClose={() => setShowWorkbench(false)} />}

      {showClearConfirm && (
        <ConfirmClearModal
          conversationCount={conversations.length}
          onCancel={() => setShowClearConfirm(false)}
          onConfirm={() => {
            clearAllConversations();
            setShowClearConfirm(false);
          }}
        />
      )}
    </div>
  );
}

export default App;
