import { ThinkingLevel } from '@google/genai';

export interface GeminiModelConfig {
  model: string;
  thinkingLevel: ThinkingLevel;
  maxUploadBytes: number;
  allowedImageMimeTypes: readonly string[];
  maxHistoryMessages: number;
}

const VALID_THINKING_LEVELS: Record<string, ThinkingLevel> = {
  LOW: ThinkingLevel.LOW,
  MEDIUM: ThinkingLevel.MEDIUM,
  HIGH: ThinkingLevel.HIGH,
  XHIGH: ThinkingLevel.XHIGH,
};

export function getModelConfig(): GeminiModelConfig {
  const rawModel = (process.env.GEMINI_MODEL || 'gemini-4-hydrogen').trim();
  const rawThinking = (process.env.GEMINI_THINKING_LEVEL || 'HIGH').trim().toUpperCase();

  return {
    model: rawModel || 'gemini-4-hydrogen',
    thinkingLevel: VALID_THINKING_LEVELS[rawThinking] ?? ThinkingLevel.HIGH,
    maxUploadBytes: 8 * 1024 * 1024, // 8 MB
    allowedImageMimeTypes: [
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
      'image/gif',
    ] as const,
    maxHistoryMessages: 30,
  };
}

export function isAllowedImageMimeType(mimeType: string): boolean {
  const normalized = mimeType.toLowerCase().trim();
  return getModelConfig().allowedImageMimeTypes.includes(normalized);
}
