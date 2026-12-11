import { GoogleGenAI, Type, type Content, type GenerateContentResponse } from '@google/genai';
import { getModelConfig } from './config';
import { MATH_TUTOR_SYSTEM_INSTRUCTION, IMAGE_INTERPRETATION_PROMPT } from './prompts';
import type {
  ApiErrorPayload,
  ChatMessage,
  GroundingSource,
  ImageInterpretationResult,
} from '../src/types/tutor';

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    const err = new Error(
      'GEMINI_API_KEY is not configured on the server. Add your Gemini API key to the environment or Settings > Secrets.'
    );
    (err as Error & { code?: string }).code = 'MISSING_API_KEY';
    throw err;
  }

  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

export function classifyGeminiError(error: unknown): {
  status: number;
  payload: ApiErrorPayload;
} {
  const errObj = error as {
    code?: string;
    status?: number;
    message?: string;
  };
  const message = errObj?.message || 'An unexpected AI service error occurred.';
  const lower = message.toLowerCase();

  if (errObj?.code === 'MISSING_API_KEY') {
    return {
      status: 503,
      payload: {
        code: 'MISSING_API_KEY',
        message:
          'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in your environment or Settings > Secrets.',
        retryable: false,
      },
    };
  }

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    errObj?.status === 401 ||
    errObj?.status === 403
  ) {
    return {
      status: 403,
      payload: {
        code: 'INVALID_API_KEY',
        message:
          'The configured Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
        retryable: false,
      },
    };
  }

  if (
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    errObj?.status === 429
  ) {
    return {
      status: 429,
      payload: {
        code: 'QUOTA_EXCEEDED',
        message:
          'Gemini API rate limit or free-tier quota was reached. Wait a few moments before trying again.',
        retryable: true,
      },
    };
  }

  if (lower.includes('not_found') || errObj?.status === 404) {
    return {
      status: 404,
      payload: {
        code: 'MODEL_NOT_FOUND',
        message: `Configured Gemini model ("${getModelConfig().model}") was not found or is unsupported.`,
        retryable: false,
      },
    };
  }

  if (errObj?.status === 400 || lower.includes('invalid_argument')) {
    return {
      status: 400,
      payload: {
        code: 'INVALID_REQUEST',
        message: 'The request could not be processed by the AI model. Check your message or image format.',
        retryable: false,
      },
    };
  }

  return {
    status: 502,
    payload: {
      code: 'UPSTREAM_ERROR',
      message: 'Failed to reach the Gemini AI service. Please try again.',
      retryable: true,
    },
  };
}

function extractInlineImageData(dataUrl: string): { mimeType: string; data: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

function buildConversationContents(messages: ChatMessage[]): Content[] {
  const config = getModelConfig();
  const recent = messages.slice(-config.maxHistoryMessages);

  return recent
    .filter((m) => m.content.trim().length > 0 || Boolean(m.attachment))
    .map((msg) => {
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> =
        [];

      if (msg.role === 'user' && msg.attachment) {
        const parsed = extractInlineImageData(msg.attachment.dataUrl);
        if (parsed) {
          parts.push({ inlineData: parsed });
        }
        const confirmedText = msg.attachment.confirmedProblemText
          ? `[Confirmed problem from uploaded image]:\n${msg.attachment.confirmedProblemText}\n\n`
          : '';
        parts.push({
          text: `${confirmedText}${msg.content}`.trim() || 'Please solve the problem in the attached image.',
        });
      } else {
        parts.push({ text: msg.content });
      }

      return {
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts,
      };
    });
}

function extractGroundingSources(response: GenerateContentResponse): GroundingSource[] {
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];

  const seen = new Set<string>();
  const sources: GroundingSource[] = [];

  for (const chunk of chunks) {
    const uri = chunk?.web?.uri;
    const title = chunk?.web?.title;
    if (uri && !seen.has(uri)) {
      seen.add(uri);
      sources.push({
        uri,
        title: title || uri,
      });
    }
  }
  return sources;
}

export interface StreamTutorParams {
  messages: ChatMessage[];
  enableWebSearch?: boolean;
  onChunk: (text: string) => void;
  onGrounding?: (sources: GroundingSource[]) => void;
  onWarning?: (warning: string) => void;
}

export async function streamTutorChat({
  messages,
  enableWebSearch = false,
  onChunk,
  onGrounding,
  onWarning,
}: StreamTutorParams): Promise<{ fullText: string; groundingSources: GroundingSource[] }> {
  const ai = getGeminiClient();
  const config = getModelConfig();
  const contents = buildConversationContents(messages);

  if (contents.length === 0) {
    const err = new Error('Conversation contains no valid messages.');
    (err as Error & { status?: number }).status = 400;
    throw err;
  }

  const runStream = async (useSearch: boolean) => {
    const stream = await ai.models.generateContentStream({
      model: config.model,
      contents,
      config: {
        systemInstruction: MATH_TUTOR_SYSTEM_INSTRUCTION,
        thinkingConfig: {
          thinkingLevel: config.thinkingLevel,
        },
        ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
      },
    });

    let fullText = '';
    const collectedSources: GroundingSource[] = [];
    const seenUris = new Set<string>();

    for await (const chunk of stream) {
      const typed = chunk as GenerateContentResponse;
      if (typed.text) {
        fullText += typed.text;
        onChunk(typed.text);
      }
      const chunkSources = extractGroundingSources(typed);
      for (const s of chunkSources) {
        if (!seenUris.has(s.uri)) {
          seenUris.add(s.uri);
          collectedSources.push(s);
        }
      }
    }

    if (collectedSources.length > 0 && onGrounding) {
      onGrounding(collectedSources);
    }

    return { fullText, groundingSources: collectedSources };
  };

  if (enableWebSearch) {
    try {
      return await runStream(true);
    } catch (searchErr) {
      const classified = classifyGeminiError(searchErr);
      // Do not fallback if key/quota/model is fatally broken
      if (
        classified.payload.code === 'MISSING_API_KEY' ||
        classified.payload.code === 'INVALID_API_KEY' ||
        classified.payload.code === 'QUOTA_EXCEEDED' ||
        classified.payload.code === 'MODEL_NOT_FOUND'
      ) {
        throw searchErr;
      }
      onWarning?.(
        'Web search grounding was unavailable for this request; continuing with core mathematical reasoning.'
      );
      return await runStream(false);
    }
  }

  return await runStream(false);
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const { payload } = classifyGeminiError(err);
      if (!payload.retryable || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

export async function interpretMathImage(
  base64Data: string,
  mimeType: string
): Promise<ImageInterpretationResult> {
  const ai = getGeminiClient();
  const config = getModelConfig();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: config.model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: base64Data,
            },
          },
          {
            text: 'Transcribe the mathematical problem(s) or diagram in this image accurately for student confirmation.',
          },
        ],
      },
      config: {
        systemInstruction: IMAGE_INTERPRETATION_PROMPT,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            readable: {
              type: Type.BOOLEAN,
              description: 'True if mathematical content in the image can be read reliably.',
            },
            problemText: {
              type: Type.STRING,
              description:
                'Full transcription of the problem using LaTeX ($...$ and $$...$$). Empty if unreadable.',
            },
            detectedTopics: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Mathematical subjects detected in the image (e.g., Calculus, Linear Algebra).',
            },
            uncertainties: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                'Specific unclear symbols, exponents, signs, or handwritten strokes needing student confirmation.',
            },
            notes: {
              type: Type.STRING,
              description: 'Brief note on image clarity, cropped elements, or diagram details.',
            },
          },
          required: ['readable', 'problemText', 'detectedTopics', 'uncertainties', 'notes'],
        },
      },
    })
  );

  const rawText = (response.text || '').trim();
  if (!rawText) {
    throw new Error('Model returned an empty image interpretation response.');
  }

  const parsed = JSON.parse(rawText) as Partial<ImageInterpretationResult>;
  return {
    readable: Boolean(parsed.readable),
    problemText: typeof parsed.problemText === 'string' ? parsed.problemText : '',
    detectedTopics: Array.isArray(parsed.detectedTopics) ? parsed.detectedTopics : [],
    uncertainties: Array.isArray(parsed.uncertainties) ? parsed.uncertainties : [],
    notes: typeof parsed.notes === 'string' ? parsed.notes : '',
  };
}
