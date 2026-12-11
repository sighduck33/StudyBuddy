import type {
  ApiErrorPayload,
  ChatMessage,
  GroundingSource,
  ImageInterpretationResult,
  VerificationReport,
} from '../types/tutor';

export class TutorApiError extends Error {
  code: ApiErrorPayload['code'];
  retryable: boolean;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'TutorApiError';
    this.code = payload.code;
    this.retryable = payload.retryable;
  }
}

export interface StreamChatHandlers {
  onChunk: (deltaText: string) => void;
  onGrounding?: (sources: GroundingSource[]) => void;
  onWarning?: (message: string) => void;
  onVerification?: (report: VerificationReport) => void;
}

export async function streamTutorResponse(
  messages: ChatMessage[],
  enableWebSearch: boolean,
  handlers: StreamChatHandlers,
  signal?: AbortSignal
): Promise<void> {
  let response: Response;
  try {
    response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          createdAt: m.createdAt,
          attachment: m.attachment,
        })),
        enableWebSearch,
      }),
      signal,
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      throw err;
    }
    throw new TutorApiError({
      code: 'NETWORK_ERROR',
      message: 'Network error while connecting to the StudyBuddy server. Check your connection and try again.',
      retryable: true,
    });
  }

  if (!response.ok) {
    let payload: ApiErrorPayload | undefined;
    try {
      const json = (await response.json()) as { error?: ApiErrorPayload };
      payload = json.error;
    } catch {
      payload = undefined;
    }
    throw new TutorApiError(
      payload ?? {
        code: 'UPSTREAM_ERROR',
        message: `Server returned status ${response.status}.`,
        retryable: response.status >= 500,
      }
    );
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new TutorApiError({
      code: 'UPSTREAM_ERROR',
      message: 'Streaming response body was unavailable.',
      retryable: true,
    });
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let receivedDone = false;

  const processEventBlock = (block: string) => {
    const lines = block.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawData) as Record<string, unknown>;
    } catch {
      return;
    }

    switch (eventName) {
      case 'chunk':
        if (typeof parsed.text === 'string') {
          handlers.onChunk(parsed.text);
        }
        break;
      case 'grounding':
        if (Array.isArray(parsed.sources)) {
          handlers.onGrounding?.(parsed.sources as GroundingSource[]);
        }
        break;
      case 'warning':
        if (typeof parsed.message === 'string') {
          handlers.onWarning?.(parsed.message);
        }
        break;
      case 'verification':
        if (parsed.verification) {
          handlers.onVerification?.(parsed.verification as VerificationReport);
        }
        break;
      case 'error':
        if (parsed.error) {
          throw new TutorApiError(parsed.error as ApiErrorPayload);
        }
        break;
      case 'done':
        receivedDone = true;
        break;
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';

    for (const part of parts) {
      if (part.trim()) {
        processEventBlock(part);
      }
    }
  }

  if (buffer.trim()) {
    processEventBlock(buffer);
  }

  if (!receivedDone) {
    throw new TutorApiError({
      code: 'UPSTREAM_ERROR',
      message: 'The response stream was interrupted before finishing.',
      retryable: true,
    });
  }
}

export async function interpretProblemImage(
  imageDataUrl: string,
  mimeType: string
): Promise<ImageInterpretationResult> {
  let response: Response;
  try {
    response = await fetch('/api/interpret-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl, mimeType }),
    });
  } catch {
    throw new TutorApiError({
      code: 'NETWORK_ERROR',
      message: 'Network error while uploading the image for interpretation.',
      retryable: true,
    });
  }

  const json = (await response.json().catch(() => ({}))) as {
    interpretation?: ImageInterpretationResult;
    error?: ApiErrorPayload;
  };

  if (!response.ok || !json.interpretation) {
    throw new TutorApiError(
      json.error ?? {
        code: 'UPSTREAM_ERROR',
        message: 'Failed to interpret the uploaded mathematical image.',
        retryable: true,
      }
    );
  }

  return json.interpretation;
}

export async function verifyMathExpression(payload: {
  operation: 'auto' | 'evaluate' | 'equivalence' | 'derivative' | 'integral';
  expression: string;
  expected?: string;
  variable?: string;
  responseText?: string;
}): Promise<VerificationReport> {
  const response = await fetch('/api/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const json = (await response.json().catch(() => ({}))) as {
    verification?: VerificationReport;
    error?: ApiErrorPayload;
  };

  if (!response.ok || !json.verification) {
    throw new TutorApiError(
      json.error ?? {
        code: 'INVALID_REQUEST',
        message: 'Could not verify the expression.',
        retryable: false,
      }
    );
  }

  return json.verification;
}
