import express, { type Request, type Response } from 'express';
import { getModelConfig, isAllowedImageMimeType } from './config';
import { classifyGeminiError, interpretMathImage, streamTutorChat } from './geminiService';
import { runExplicitVerification, verifyTutorResponse, type VerifyRequest } from './mathEngine';
import type { ChatMessage } from '../src/types/tutor';

export function parseBase64ImageInput(dataUrlOrBase64: string, providedMimeType?: string): {
  base64Data: string;
  mimeType: string;
  byteLength: number;
} {
  let mimeType = (providedMimeType || '').toLowerCase().trim();
  let base64Data = dataUrlOrBase64.trim();

  const dataUrlMatch = base64Data.match(/^data:([^;]+);base64,(.+)$/);
  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1].toLowerCase().trim();
    base64Data = dataUrlMatch[2];
  }

  // Approximate decoded byte length from base64 string
  const padding = base64Data.endsWith('==') ? 2 : base64Data.endsWith('=') ? 1 : 0;
  const byteLength = Math.floor((base64Data.length * 3) / 4) - padding;

  return { base64Data, mimeType, byteLength };
}

export async function handleHealth(_req: Request, res: Response): Promise<void> {
  const config = getModelConfig();
  res.json({
    ok: true,
    model: config.model,
    hasApiKey: Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY.trim() !== '' &&
        process.env.GEMINI_API_KEY.trim() !== 'your_gemini_api_key_here'
    ),
  });
}

export async function handleChatStream(req: Request, res: Response): Promise<void> {
  const body = req.body as {
    messages?: ChatMessage[];
    enableWebSearch?: boolean;
  };

  if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
    res.status(400).json({
      error: {
        code: 'INVALID_REQUEST',
        message: 'Please enter a mathematical question or attach a confirmed problem image.',
        retryable: false,
      },
    });
    return;
  }

  const lastMsg = body.messages[body.messages.length - 1];
  if (!lastMsg || (!lastMsg.content?.trim() && !lastMsg.attachment)) {
    res.status(400).json({
      error: {
        code: 'INVALID_REQUEST',
        message: 'Message cannot be empty.',
        retryable: false,
      },
    });
    return;
  }

  // Validate any inline attachments before streaming
  const config = getModelConfig();
  for (const msg of body.messages) {
    if (msg.attachment?.dataUrl) {
      const parsed = parseBase64ImageInput(msg.attachment.dataUrl, msg.attachment.mimeType);
      if (!isAllowedImageMimeType(parsed.mimeType)) {
        res.status(415).json({
          error: {
            code: 'UNSUPPORTED_MEDIA',
            message: `Unsupported image format (${parsed.mimeType || 'unknown'}). Allowed: PNG, JPEG, WebP, GIF.`,
            retryable: false,
          },
        });
        return;
      }
      if (parsed.byteLength > config.maxUploadBytes) {
        res.status(413).json({
          error: {
            code: 'PAYLOAD_TOO_LARGE',
            message: 'Attached image exceeds the 8 MB size limit.',
            retryable: false,
          },
        });
        return;
      }
    }
  }

  // Begin SSE response
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });

  const sendEvent = (event: string, data: unknown) => {
    if (clientClosed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const result = await streamTutorChat({
      messages: body.messages,
      enableWebSearch: Boolean(body.enableWebSearch),
      onChunk: (text) => {
        sendEvent('chunk', { text });
      },
      onGrounding: (sources) => {
        sendEvent('grounding', { sources });
      },
      onWarning: (warning) => {
        sendEvent('warning', { message: warning });
      },
    });

    if (!clientClosed) {
      // Run independent server-side mathematical verification on the completed response
      const verification = verifyTutorResponse(result.fullText);
      sendEvent('verification', { verification });
      sendEvent('done', { ok: true });
      res.end();
    }
  } catch (err) {
    const { payload } = classifyGeminiError(err);
    sendEvent('error', { error: payload });
    if (!res.writableEnded) {
      res.end();
    }
  }
}

export async function handleInterpretImage(req: Request, res: Response): Promise<void> {
  const body = req.body as {
    imageDataUrl?: string;
    mimeType?: string;
  };

  if (!body || typeof body.imageDataUrl !== 'string' || !body.imageDataUrl.trim()) {
    res.status(400).json({
      error: {
        code: 'INVALID_REQUEST',
        message: 'No image data was provided.',
        retryable: false,
      },
    });
    return;
  }

  const parsed = parseBase64ImageInput(body.imageDataUrl, body.mimeType);
  if (!isAllowedImageMimeType(parsed.mimeType)) {
    res.status(415).json({
      error: {
        code: 'UNSUPPORTED_MEDIA',
        message: `Unsupported image format (${parsed.mimeType || 'unknown'}). Please upload PNG, JPEG, WebP, or GIF.`,
        retryable: false,
      },
    });
    return;
  }

  const config = getModelConfig();
  if (parsed.byteLength > config.maxUploadBytes) {
    res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Image exceeds the 8 MB limit. Please compress or crop the image and try again.',
        retryable: false,
      },
    });
    return;
  }

  try {
    const interpretation = await interpretMathImage(parsed.base64Data, parsed.mimeType);
    res.json({ interpretation });
  } catch (err) {
    const { status, payload } = classifyGeminiError(err);
    res.status(status).json({ error: payload });
  }
}

export async function handleVerifyMath(req: Request, res: Response): Promise<void> {
  const body = req.body as Partial<VerifyRequest>;
  if (!body || (!body.expression?.trim() && !body.responseText?.trim())) {
    res.status(400).json({
      error: {
        code: 'INVALID_REQUEST',
        message: 'Provide a mathematical expression or response text to verify.',
        retryable: false,
      },
    });
    return;
  }

  const report = runExplicitVerification({
    operation: body.operation ?? 'evaluate',
    expression: body.expression ?? '',
    expected: body.expected,
    variable: body.variable,
    responseText: body.responseText,
  });

  res.json({ verification: report });
}

export function createApiRouter(): express.Router {
  const router = express.Router();
  router.get('/health', handleHealth);
  router.post('/chat', handleChatStream);
  router.post('/interpret-image', handleInterpretImage);
  router.post('/verify', handleVerifyMath);
  return router;
}
