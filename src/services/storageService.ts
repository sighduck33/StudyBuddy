import type { Conversation } from '../types/tutor';

export interface ConversationRepository {
  loadAll(): Conversation[];
  saveAll(conversations: Conversation[]): void;
  clearAll(): void;
  getActiveId(): string | null;
  setActiveId(id: string | null): void;
}

const CONVERSATIONS_KEY = 'studybuddy.conversations.v1';
const ACTIVE_ID_KEY = 'studybuddy.activeConversationId.v1';
const THEME_KEY = 'studybuddy.theme.v1';

export type ThemeMode = 'dark' | 'light';

export function createLocalConversationRepository(): ConversationRepository {
  return {
    loadAll(): Conversation[] {
      try {
        const raw = window.localStorage.getItem(CONVERSATIONS_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
          .filter(
            (item): item is Conversation =>
              Boolean(item) &&
              typeof item.id === 'string' &&
              typeof item.title === 'string' &&
              Array.isArray(item.messages)
          )
          .map((conv) => ({
            ...conv,
            // Ensure interrupted streaming flags from previous sessions are cleared on reload
            messages: conv.messages.map((m) => ({
              ...m,
              isStreaming: false,
            })),
          }));
      } catch {
        return [];
      }
    },

    saveAll(conversations: Conversation[]): void {
      try {
        window.localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations));
      } catch {
        // Handle storage quota exceeded gracefully by trimming oldest image dataUrls if needed
        try {
          const compact = conversations.map((c, idx) =>
            idx > 2
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.attachment
                      ? { ...m, attachment: { ...m.attachment, dataUrl: '' } }
                      : m
                  ),
                }
              : c
          );
          window.localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(compact));
        } catch {
          // Ignore if localStorage is completely unavailable
        }
      }
    },

    clearAll(): void {
      try {
        window.localStorage.removeItem(CONVERSATIONS_KEY);
        window.localStorage.removeItem(ACTIVE_ID_KEY);
      } catch {
        // Ignore
      }
    },

    getActiveId(): string | null {
      try {
        return window.localStorage.getItem(ACTIVE_ID_KEY);
      } catch {
        return null;
      }
    },

    setActiveId(id: string | null): void {
      try {
        if (id) {
          window.localStorage.setItem(ACTIVE_ID_KEY, id);
        } else {
          window.localStorage.removeItem(ACTIVE_ID_KEY);
        }
      } catch {
        // Ignore
      }
    },
  };
}

export function loadSavedTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore
  }
}
