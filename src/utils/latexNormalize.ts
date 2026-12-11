/**
 * Converts \[ ... \] and \( ... \) LaTeX delimiters to $$ ... $$ and $ ... $
 * outside of fenced code blocks and inline code spans so remark-math renders them reliably.
 */
export function normalizeLatexDelimiters(markdown: string): string {
  const codeBlockSegments = markdown.split(/(```[\s\S]*?```|`[^`\n]+`)/g);

  return codeBlockSegments
    .map((segment, index) => {
      // Odd indices are fenced/inline code blocks; leave them untouched
      if (index % 2 === 1) return segment;

      return segment
        .replace(/\\\[([\s\S]*?)\\\]/g, (_match, inner: string) => `\n$$\n${inner.trim()}\n$$\n`)
        .replace(/\\\(([\s\S]*?)\\\)/g, (_match, inner: string) => `$${inner.trim()}$`);
    })
    .join('');
}

export function deriveConversationTitle(text: string, hasImage = false): string {
  const cleaned = text
    .replace(/\$\$/g, '')
    .replace(/\$/g, '')
    .replace(/\[Confirmed problem from uploaded image\]:?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return hasImage ? 'Uploaded Math Problem' : 'New Math Session';
  }

  if (cleaned.length <= 46) return cleaned;
  return `${cleaned.slice(0, 44).trimEnd()}…`;
}
