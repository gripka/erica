const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'strong',
  'em',
  'u',
  'ul',
  'ol',
  'li',
  'h3',
  'blockquote',
]);

const TAG_ALIASES: Record<string, string> = {
  b: 'strong',
  i: 'em',
  h1: 'h3',
  h2: 'h3',
  h4: 'h3',
  h5: 'h3',
  h6: 'h3',
  div: 'p',
};

const DANGEROUS_CONTAINER_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'svg',
  'object',
  'embed',
  'noscript',
  'template',
  'math',
  'head',
  'xmp',
  'noembed',
  'noframes',
  'applet',
]);

const BLOCK_TAGS = new Set(['p', 'h3', 'blockquote', 'ul', 'ol']);

const ALLOWLISTED_TAG_PATTERN =
  /<\/?(?:p|br|strong|em|u|ul|ol|li|h3|blockquote)(?=[\s/>]|$)/i;

export function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isAsciiLetter(ch: string | undefined): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isTagNameChar(ch: string | undefined): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    (code >= 48 && code <= 57) ||
    ch === '-' ||
    ch === ':'
  );
}

function findTagEnd(input: string, start: number): number {
  let quote: string | null = null;
  for (let i = start; i < input.length; i += 1) {
    const ch = input[i]!;
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i;
    }
  }
  return -1;
}

function findClosingContainerTagEnd(
  input: string,
  tagName: string,
  fromIndex: number,
): number {
  const lower = input.toLowerCase();
  const needle = `</${tagName}`;
  let searchPos = fromIndex;
  while (searchPos < lower.length) {
    const idx = lower.indexOf(needle, searchPos);
    if (idx === -1) return input.length;
    const afterName = idx + needle.length;
    const nextCh = lower[afterName];
    if (
      nextCh === '>' ||
      nextCh === ' ' ||
      nextCh === '\t' ||
      nextCh === '\n' ||
      nextCh === '\r' ||
      nextCh === '/'
    ) {
      const end = input.indexOf('>', afterName);
      return end === -1 ? input.length : end + 1;
    }
    searchPos = afterName;
  }
  return input.length;
}

function sanitizePass(input: string): string {
  const out: string[] = [];
  const stack: string[] = [];
  let i = 0;

  const closeTag = (tag: string) => {
    const idx = stack.lastIndexOf(tag);
    if (idx === -1) return;
    while (stack.length > idx) {
      const popped = stack.pop()!;
      out.push(`</${popped}>`);
    }
  };

  while (i < input.length) {
    const ch = input[i]!;
    if (ch !== '<') {
      out.push(ch);
      i += 1;
      continue;
    }

    // HTML comments: <!-- ... -->
    if (input.startsWith('<!--', i)) {
      const end = input.indexOf('-->', i + 4);
      i = end === -1 ? input.length : end + 3;
      continue;
    }

    const next = input[i + 1];

    // Processing instructions / declarations: <? ... ?> or <! ... >
    if (next === '!' || next === '?') {
      const end = input.indexOf('>', i + 2);
      i = end === -1 ? input.length : end + 1;
      continue;
    }

    const isClosing = next === '/';
    const nameStart = isClosing ? i + 2 : i + 1;
    if (!isAsciiLetter(input[nameStart])) {
      // Literal '<' not starting an HTML tag (e.g. "ansiedade < 3 meses")
      out.push('<');
      i += 1;
      continue;
    }

    let nameEnd = nameStart;
    while (nameEnd < input.length && isTagNameChar(input[nameEnd])) {
      nameEnd += 1;
    }
    const rawTagName = input.slice(nameStart, nameEnd).toLowerCase();
    const tagEnd = findTagEnd(input, nameEnd);
    if (tagEnd === -1) {
      // Unclosed trailing tag fragment — drop it completely
      break;
    }

    const afterTag = tagEnd + 1;

    if (DANGEROUS_CONTAINER_TAGS.has(rawTagName)) {
      if (!isClosing) {
        i = findClosingContainerTagEnd(input, rawTagName, afterTag);
      } else {
        i = afterTag;
      }
      continue;
    }

    const normalized = TAG_ALIASES[rawTagName] ?? rawTagName;

    if (!ALLOWED_TAGS.has(normalized)) {
      i = afterTag;
      continue;
    }

    if (normalized === 'br') {
      if (!isClosing) {
        out.push('<br>');
      }
      i = afterTag;
      continue;
    }

    if (isClosing) {
      closeTag(normalized);
      i = afterTag;
      continue;
    }

    // Prevent invalid nesting of block tags inside <p> / <h3> or nested <li>
    if (BLOCK_TAGS.has(normalized)) {
      const top = stack[stack.length - 1];
      if (top === 'p' || top === 'h3') {
        closeTag(top);
      }
      // Avoid redundant <p> directly inside <li> when normalizing <div> -> <p>
      if (normalized === 'p' && stack[stack.length - 1] === 'li') {
        i = afterTag;
        continue;
      }
    }

    if (normalized === 'li') {
      if (!stack.includes('ul') && !stack.includes('ol')) {
        i = afterTag;
        continue;
      }
      if (stack[stack.length - 1] === 'li') {
        closeTag('li');
      }
    }

    out.push(`<${normalized}>`);
    stack.push(normalized);
    i = afterTag;
  }

  while (stack.length > 0) {
    out.push(`</${stack.pop()!}>`);
  }

  return out.join('');
}

function hasVisibleClinicalText(htmlOrText: string): boolean {
  const plain = htmlOrText
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\u00a0/g, ' ')
    .trim();
  return plain.length > 0;
}

/**
 * Sanitizes clinical/document rich text using a strict tag allowlist
 * (p, br, strong, em, u, ul, ol, li, h3, blockquote) with ZERO attributes.
 * Preserves legacy plain text cleanly when no HTML tags are present.
 */
export function sanitizeClinicalHtml(raw: string): string {
  if (!raw) return '';
  let current = raw
    .replace(/\u0000/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');

  for (let pass = 0; pass < 5; pass += 1) {
    const next = sanitizePass(current);
    if (next === current) break;
    current = next;
  }

  const trimmed = current.trim();
  if (!trimmed || !hasVisibleClinicalText(trimmed)) {
    return '';
  }

  return trimmed;
}

export function sanitizeClinicalNullable(
  raw: string | null | undefined,
): string | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  const sanitized = sanitizeClinicalHtml(raw);
  return sanitized.length > 0 ? sanitized : null;
}

export function isRichClinicalHtml(value: string): boolean {
  return ALLOWLISTED_TAG_PATTERN.test(value);
}

/**
 * Renders sanitized clinical HTML for safe UI/print display.
 * Backward-compatible with legacy plain-text records: escapes HTML entities
 * and converts line breaks into clean <p> / <br> structure.
 */
export function renderSafeClinicalHtml(raw: string | null | undefined): string {
  if (!raw) return '';
  const sanitized = sanitizeClinicalHtml(raw);
  if (!sanitized) return '';

  if (isRichClinicalHtml(sanitized)) {
    return sanitized;
  }

  const escaped = escapeHtmlText(sanitized);
  const paragraphs = escaped
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => `<p>${part.replace(/\n/g, '<br>')}</p>`);

  return paragraphs.join('');
}

/**
 * Extracts clean plain text for excerpts, search indexing, and word counting.
 */
export function extractPlainClinicalText(raw: string | null | undefined): string {
  if (!raw) return '';
  const sanitized = sanitizeClinicalHtml(raw);
  if (!sanitized) return '';

  if (!isRichClinicalHtml(sanitized)) {
    return sanitized;
  }

  return sanitized
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|h3|blockquote|li|ul|ol)>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
