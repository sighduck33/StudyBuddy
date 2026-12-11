import { describe, expect, it } from 'vitest';
import { deriveConversationTitle, normalizeLatexDelimiters } from '../src/utils/latexNormalize';
import { MAX_IMAGE_BYTES, validateImageFile } from '../src/utils/imageValidation';
import { classifyGeminiError } from '../server/geminiService';
import { parseBase64ImageInput } from '../server/routes';

describe('latexNormalize utilities', () => {
  it('converts \\[...\\] and \\(...\\) outside code blocks', () => {
    const input = 'Solve \\(x^2 = 9\\) and display:\n\\[\\int_0^1 x^2\\,dx = \\frac{1}{3}\\]';
    const out = normalizeLatexDelimiters(input);
    expect(out).toContain('$x^2 = 9$');
    expect(out).toContain('$$\n\\int_0^1 x^2\\,dx = \\frac{1}{3}\n$$');
  });

  it('preserves backslashes inside fenced code blocks', () => {
    const input = '```tex\n\\[x + y\\]\n```';
    expect(normalizeLatexDelimiters(input)).toBe(input);
  });

  it('derives clean conversation titles', () => {
    expect(deriveConversationTitle('$$\\int x^2 dx$$')).toBe('\\int x^2 dx');
    expect(deriveConversationTitle('', true)).toBe('Uploaded Math Problem');
  });
});

describe('image validation & server payload parsing', () => {
  it('rejects unsupported MIME types and oversized images', () => {
    const badMime = { type: 'application/pdf', size: 1024 } as File;
    expect(validateImageFile(badMime).valid).toBe(false);

    const tooLarge = { type: 'image/png', size: MAX_IMAGE_BYTES + 1 } as File;
    expect(validateImageFile(tooLarge).valid).toBe(false);

    const valid = { type: 'image/png', size: 2048 } as File;
    expect(validateImageFile(valid).valid).toBe(true);
  });

  it('parses base64 data URLs and computes byte length', () => {
    const parsed = parseBase64ImageInput('data:image/png;base64,SGVsbG8=');
    expect(parsed.mimeType).toBe('image/png');
    expect(parsed.base64Data).toBe('SGVsbG8=');
    expect(parsed.byteLength).toBe(5);
  });
});

describe('Gemini error classification', () => {
  it('maps missing API key, quota exhaustion, and 404 model errors clearly', () => {
    const missing = Object.assign(new Error('missing'), { code: 'MISSING_API_KEY' });
    expect(classifyGeminiError(missing).status).toBe(503);
    expect(classifyGeminiError(missing).payload.code).toBe('MISSING_API_KEY');

    const quota = Object.assign(new Error('RESOURCE_EXHAUSTED quota'), { status: 429 });
    expect(classifyGeminiError(quota).status).toBe(429);
    expect(classifyGeminiError(quota).payload.code).toBe('QUOTA_EXCEEDED');

    const notFound = Object.assign(new Error('NOT_FOUND'), { status: 404 });
    expect(classifyGeminiError(notFound).status).toBe(404);
    expect(classifyGeminiError(notFound).payload.code).toBe('MODEL_NOT_FOUND');
  });
});
