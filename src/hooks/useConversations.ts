import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createLocalConversationRepository } from '../services/storageService';
import { streamTutorResponse, TutorApiError } from '../services/tutorApi';
import { deriveConversationTitle } from '../utils/latexNormalize';
import type { ChatMessage, Conversation, ImageAttachment } from '../types/tutor';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function createEmptyConversation(): Conversation {
  const now = Date.now();
  return {
    id: createId(),
    title: 'New Math Session',
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

export function useConversations() {
  const repo = useMemo(() => createLocalConversationRepository(), []);

  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const loaded = repo.loadAll();
    if (loaded.length > 0) return loaded;
    return [createEmptyConversation()];
  });

  const [activeId, setActiveId] = useState<string>(() => {
    const loaded = repo.loadAll();
    const savedActive = repo.getActiveId();
    if (savedActive && loaded.some((c) => c.id === savedActive)) {
      return savedActive;
    }
    return loaded[0]?.id ?? '';
  });

  // Keep activeId synchronized if initial state created a fresh conversation
  useEffect(() => {
    if (!activeId || !conversations.some((c) => c.id === activeId)) {
      const fallbackId = conversations[0]?.id ?? '';
      if (fallbackId) setActiveId(fallbackId);
    }
  }, [activeId, conversations]);

  useEffect(() => {
    repo.saveAll(conversations);
  }, [conversations, repo]);

  useEffect(() => {
    if (activeId) repo.setActiveId(activeId);
  }, [activeId, repo]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? conversations[0] ?? null,
    [conversations, activeId]
  );

  const [isStreaming, setIsStreaming] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const startNewConversation = useCallback(() => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    // Reuse existing empty conversation if the current one has no messages
    const existingEmpty = conversations.find((c) => c.messages.length === 0);
    if (existingEmpty) {
      setActiveId(existingEmpty.id);
      return;
    }
    const fresh = createEmptyConversation();
    setConversations((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
  }, [conversations, isStreaming]);

  const selectConversation = useCallback(
    (id: string) => {
      if (isStreaming && id !== activeId) {
        abortControllerRef.current?.abort();
        setIsStreaming(false);
      }
      setActiveId(id);
    },
    [activeId, isStreaming]
  );

  const renameConversation = useCallback((id: string, nextTitle: string) => {
    const trimmed = nextTitle.trim();
    if (!trimmed) return;
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: trimmed, updatedAt: Date.now() } : c))
    );
  }, []);

  const deleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const remaining = prev.filter((c) => c.id !== id);
        if (remaining.length === 0) {
          const fresh = createEmptyConversation();
          setActiveId(fresh.id);
          return [fresh];
        }
        if (id === activeId) {
          setActiveId(remaining[0].id);
        }
        return remaining;
      });
    },
    [activeId]
  );

  const clearAllConversations = useCallback(() => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    repo.clearAll();
    const fresh = createEmptyConversation();
    setConversations([fresh]);
    setActiveId(fresh.id);
  }, [isStreaming, repo]);

  const stopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
  }, []);

  const updateAssistantMessage = useCallback(
    (convId: string, assistantId: string, updater: (msg: ChatMessage) => ChatMessage) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: c.messages.map((m) => (m.id === assistantId ? updater(m) : m)),
              }
            : c
        )
      );
    },
    []
  );

  const sendMessage = useCallback(
    async (
      rawText: string,
      options?: {
        attachment?: ImageAttachment;
        enableWebSearch?: boolean;
        retryAssistantId?: string;
      }
    ) => {
      if (!activeConversation || isStreaming) return;
      const convId = activeConversation.id;
      const text = rawText.trim();
      const attachment = options?.attachment;

      if (!text && !attachment) return;

      let historyForRequest: ChatMessage[];
      const assistantId = options?.retryAssistantId ?? createId();

      if (options?.retryAssistantId) {
        // Retry failed assistant message without duplicating the user message
        const existingMsgs = activeConversation.messages;
        const targetIndex = existingMsgs.findIndex((m) => m.id === options.retryAssistantId);
        const precedingMsgs =
          targetIndex >= 0 ? existingMsgs.slice(0, targetIndex) : existingMsgs;
        historyForRequest = precedingMsgs;

        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  updatedAt: Date.now(),
                  messages: [
                    ...precedingMsgs,
                    {
                      id: assistantId,
                      role: 'assistant',
                      content: '',
                      createdAt: Date.now(),
                      isStreaming: true,
                    },
                  ],
                }
              : c
          )
        );
      } else {
        const userMessage: ChatMessage = {
          id: createId(),
          role: 'user',
          content: text,
          createdAt: Date.now(),
          attachment,
        };

        const assistantPlaceholder: ChatMessage = {
          id: assistantId,
          role: 'assistant',
          content: '',
          createdAt: Date.now(),
          isStreaming: true,
        };

        historyForRequest = [...activeConversation.messages, userMessage];
        const isFirstUserMessage = activeConversation.messages.length === 0;
        const nextTitle = isFirstUserMessage
          ? deriveConversationTitle(attachment?.confirmedProblemText || text, Boolean(attachment))
          : activeConversation.title;

        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  title: nextTitle,
                  updatedAt: Date.now(),
                  messages: [...c.messages, userMessage, assistantPlaceholder],
                }
              : c
          )
        );
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsStreaming(true);

      try {
        await streamTutorResponse(
          historyForRequest,
          Boolean(options?.enableWebSearch),
          {
            onChunk: (delta) => {
              updateAssistantMessage(convId, assistantId, (msg) => ({
                ...msg,
                content: msg.content + delta,
              }));
            },
            onGrounding: (sources) => {
              updateAssistantMessage(convId, assistantId, (msg) => ({
                ...msg,
                groundingSources: sources,
                groundingUsed: sources.length > 0,
              }));
            },
            onWarning: (warning) => {
              updateAssistantMessage(convId, assistantId, (msg) => ({
                ...msg,
                groundingUnavailableReason: warning,
              }));
            },
            onVerification: (verification) => {
              updateAssistantMessage(convId, assistantId, (msg) => ({
                ...msg,
                verification,
              }));
            },
          },
          controller.signal
        );

        updateAssistantMessage(convId, assistantId, (msg) => ({
          ...msg,
          isStreaming: false,
        }));
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          updateAssistantMessage(convId, assistantId, (msg) => ({
            ...msg,
            isStreaming: false,
            content: msg.content || '*Response generation stopped by user.*',
          }));
        } else {
          const message =
            err instanceof TutorApiError
              ? err.message
              : err instanceof Error
              ? err.message
              : 'An unexpected error occurred while generating the response.';

          updateAssistantMessage(convId, assistantId, (msg) => ({
            ...msg,
            isStreaming: false,
            error: message,
          }));
        }
      } finally {
        abortControllerRef.current = null;
        setIsStreaming(false);
      }
    },
    [activeConversation, isStreaming, updateAssistantMessage]
  );

  return {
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
  };
}
