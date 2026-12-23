/**
 * Pure client-side developer and text transformation utilities.
 */

export interface JsonParseResult {
  ok: boolean;
  value?: unknown;
  error?: string;
  line?: number;
  column?: number;
}

export function parseJsonWithPosition(input: string): JsonParseResult {
  try {
    const value = JSON.parse(input);
    return { ok: true, value };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON syntax.';
    const posMatch = message.match(/position\s+(\d+)/i);
    if (posMatch) {
      const offset = Number(posMatch[1]);
      const slice = input.slice(0, offset);
      const lines = slice.split('\n');
      return {
        ok: false,
        error: message,
        line: lines.length,
        column: lines[lines.length - 1].length + 1,
      };
    }
    const lineColMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);
    if (lineColMatch) {
      return {
        ok: false,
        error: message,
        line: Number(lineColMatch[1]),
        column: Number(lineColMatch[2]),
      };
    }
    return { ok: false, error: message };
  }
}

function toPascalCase(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9]+/g, ' ').trim();
  if (!cleaned) return 'Item';
  return cleaned
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

function safePropKey(key: string): string {
  return /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key) ? key : JSON.stringify(key);
}

/**
 * Generates clean TypeScript interfaces/types from an arbitrary parsed JSON value.
 */
export function jsonToTypeScript(
  value: unknown,
  rootName = 'Root',
): string {
  const interfaces = new Map<string, string>();
  const usedNames = new Set<string>();

  const claimName = (preferred: string): string => {
    const base = toPascalCase(preferred) || 'GeneratedType';
    if (!usedNames.has(base)) {
      usedNames.add(base);
      return base;
    }
    let idx = 2;
    while (usedNames.has(`${base}${idx}`)) idx++;
    const next = `${base}${idx}`;
    usedNames.add(next);
    return next;
  };

  const inferType = (val: unknown, hint: string): string => {
    if (val === null) return 'null';
    if (Array.isArray(val)) {
      if (val.length === 0) return 'unknown[]';
      const allObjects = val.every(
        (item) => typeof item === 'object' && item !== null && !Array.isArray(item),
      );
      if (allObjects) {
        const mergedKeys = new Map<string, { vals: unknown[]; count: number }>();
        const objs = val as Record<string, unknown>[];
        for (const obj of objs) {
          for (const [k, v] of Object.entries(obj)) {
            const entry = mergedKeys.get(k) ?? { vals: [], count: 0 };
            entry.vals.push(v);
            entry.count++;
            mergedKeys.set(k, entry);
          }
        }
        const itemName = claimName(`${hint}Item`);
        const lines = Array.from(mergedKeys.entries()).map(([k, info]) => {
          const optional = info.count < objs.length ? '?' : '';
          const types = Array.from(
            new Set(info.vals.map((v) => inferType(v, k))),
          );
          return `  ${safePropKey(k)}${optional}: ${types.join(' | ')};`;
        });
        interfaces.set(
          itemName,
          `export interface ${itemName} {\n${lines.join('\n')}\n}`,
        );
        return `${itemName}[]`;
      }
      const elemTypes = Array.from(
        new Set(val.map((item) => inferType(item, hint))),
      );
      return elemTypes.length === 1
        ? `${elemTypes[0]}[]`
        : `(${elemTypes.join(' | ')})[]`;
    }
    if (typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      const name = claimName(hint);
      const entries = Object.entries(obj);
      if (!entries.length) {
        interfaces.set(name, `export type ${name} = Record<string, unknown>;`);
        return name;
      }
      const lines = entries.map(
        ([k, v]) => `  ${safePropKey(k)}: ${inferType(v, k)};`,
      );
      interfaces.set(name, `export interface ${name} {\n${lines.join('\n')}\n}`);
      return name;
    }
    return typeof val;
  };

  const rootType = inferType(value, rootName);
  const blocks = Array.from(interfaces.values());
  if (!interfaces.has(toPascalCase(rootName))) {
    blocks.unshift(`export type ${toPascalCase(rootName)} = ${rootType};`);
  }
  return blocks.join('\n\n');
}

export function encodeBase64Utf8(text: string, urlSafe = false): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary);
  return urlSafe
    ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
    : b64;
}

export function decodeBase64Utf8(input: string): string {
  const normalized = input
    .trim()
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  isExpired: boolean | null;
  expiresAt: string | null;
  issuedAt: string | null;
  notBefore: string | null;
}

function formatJwtNumericDate(val: unknown): string | null {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  return new Date(val * 1000).toISOString();
}

export function decodeJwt(rawToken: string): DecodedJwt {
  const token = rawToken.trim().replace(/^Bearer\s+/i, '');
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1]) {
    throw new Error('JWT must contain 3 dot-separated segments (header.payload.signature).');
  }
  const header = JSON.parse(decodeBase64Utf8(parts[0])) as Record<string, unknown>;
  const payload = JSON.parse(decodeBase64Utf8(parts[1])) as Record<string, unknown>;
  const exp = typeof payload.exp === 'number' ? payload.exp : null;

  return {
    header,
    payload,
    signature: parts[2],
    isExpired: exp !== null ? Date.now() >= exp * 1000 : null,
    expiresAt: formatJwtNumericDate(payload.exp),
    issuedAt: formatJwtNumericDate(payload.iat),
    notBefore: formatJwtNumericDate(payload.nbf),
  };
}

export interface DiffLine {
  type: 'same' | 'added' | 'removed';
  leftLine: number | null;
  rightLine: number | null;
  text: string;
}

export function computeLineDiff(leftText: string, rightText: string): DiffLine[] {
  const a = leftText.split(/\r?\n/);
  const b = rightText.split(/\r?\n/);
  const m = a.length;
  const n = b.length;

  // Guard against huge inputs in DP table
  if (m * n > 2_500_000) {
    throw new Error('Inputs are too large for line-by-line LCS diff (keep under ~1,500 lines per side).');
  }

  const dp: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] =
        a[i] === b[j]
          ? 1 + dp[i + 1][j + 1]
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: 'same', leftLine: i + 1, rightLine: j + 1, text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'removed', leftLine: i + 1, rightLine: null, text: a[i] });
      i++;
    } else {
      result.push({ type: 'added', leftLine: null, rightLine: j + 1, text: b[j] });
      j++;
    }
  }
  while (i < m) {
    result.push({ type: 'removed', leftLine: i + 1, rightLine: null, text: a[i] });
    i++;
  }
  while (j < n) {
    result.push({ type: 'added', leftLine: null, rightLine: j + 1, text: b[j] });
    j++;
  }
  return result;
}

export interface TextStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  readingTimeSec: number;
  speakingTimeSec: number;
  avgWordsPerSentence: number;
  readabilityScore: number | null;
  readabilityLabel: string;
  topWords: { word: string; count: number }[];
}

function countEnglishSyllables(rawWord: string): number {
  const word = rawWord.toLowerCase().replace(/[^a-z]/g, '');
  if (!word) return 0;
  if (word.length <= 3) return 1;
  const trimmed = word
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '')
    .replace(/^y/, '');
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

function describeReadability(score: number): string {
  if (score >= 80) return 'Easy · Conversational';
  if (score >= 60) return 'Standard · Plain English';
  if (score >= 45) return 'Moderate · High School / Web';
  if (score >= 30) return 'Dense · College / Technical';
  return 'Very Dense · Academic / Legal';
}

export function computeTextStats(text: string): TextStats {
  const trimmed = text.trim();
  const wordMatches = trimmed ? trimmed.match(/\b[\p{L}\p{N}'’-]+\b/gu) ?? [] : [];
  const words = wordMatches.length;
  const characters = text.length;
  const charactersNoSpaces = text.replace(/\s/g, '').length;
  const sentences = trimmed
    ? trimmed.split(/[.!?]+(?=\s|$)/).filter((s) => s.trim().length > 0).length
    : 0;
  const paragraphs = trimmed
    ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length
    : 0;
  const lines = text === '' ? 0 : text.split(/\r?\n/).length;

  const freq = new Map<string, number>();
  let totalSyllables = 0;
  for (const w of wordMatches) {
    const lower = w.toLowerCase();
    freq.set(lower, (freq.get(lower) ?? 0) + 1);
    totalSyllables += countEnglishSyllables(w);
  }
  const topWords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([word, count]) => ({ word, count }));

  const effectiveSentences = Math.max(1, sentences);
  const avgWordsPerSentence =
    words > 0 ? Math.round((words / effectiveSentences) * 10) / 10 : 0;
  const readabilityScore =
    words >= 5
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              206.835 -
                1.015 * (words / effectiveSentences) -
                84.6 * (totalSyllables / words),
            ),
          ),
        )
      : null;

  return {
    words,
    characters,
    charactersNoSpaces,
    sentences,
    paragraphs,
    lines,
    readingTimeSec: Math.ceil((words / 225) * 60),
    speakingTimeSec: Math.ceil((words / 135) * 60),
    avgWordsPerSentence,
    readabilityScore,
    readabilityLabel:
      readabilityScore === null
        ? 'Add 5+ words'
        : describeReadability(readabilityScore),
    topWords,
  };
}

export type CaseMode =
  | 'upper'
  | 'lower'
  | 'title'
  | 'sentence'
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'kebab'
  | 'constant';

function splitWords(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function transformCase(text: string, mode: CaseMode): string {
  switch (mode) {
    case 'upper':
      return text.toUpperCase();
    case 'lower':
      return text.toLowerCase();
    case 'title':
      return text.replace(/\b\w+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    case 'sentence':
      return text
        .toLowerCase()
        .replace(/(^\s*\p{L}|[.!?]\s+\p{L})/gu, (m) => m.toUpperCase());
    case 'camel':
      return text
        .split(/\r?\n/)
        .map((line) => {
          const words = splitWords(line);
          return words
            .map((w, i) =>
              i === 0
                ? w.toLowerCase()
                : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
            )
            .join('');
        })
        .join('\n');
    case 'pascal':
      return text
        .split(/\r?\n/)
        .map((line) =>
          splitWords(line)
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join(''),
        )
        .join('\n');
    case 'snake':
      return text
        .split(/\r?\n/)
        .map((line) => splitWords(line).map((w) => w.toLowerCase()).join('_'))
        .join('\n');
    case 'kebab':
      return text
        .split(/\r?\n/)
        .map((line) => splitWords(line).map((w) => w.toLowerCase()).join('-'))
        .join('\n');
    case 'constant':
      return text
        .split(/\r?\n/)
        .map((line) => splitWords(line).map((w) => w.toUpperCase()).join('_'))
        .join('\n');
  }
}

export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export interface CleanTextOptions {
  trimLines?: boolean;
  collapseSpaces?: boolean;
  removeBlankLines?: boolean;
  deduplicateLines?: boolean;
  caseInsensitiveDedupe?: boolean;
  sortLines?: 'none' | 'asc' | 'desc';
}

export function cleanText(text: string, opts: CleanTextOptions): string {
  let lines = text.split(/\r?\n/);

  if (opts.trimLines) {
    lines = lines.map((l) => l.trim());
  }
  if (opts.collapseSpaces) {
    lines = lines.map((l) => l.replace(/[ \t]{2,}/g, ' '));
  }
  if (opts.removeBlankLines) {
    lines = lines.filter((l) => l.trim().length > 0);
  }
  if (opts.deduplicateLines) {
    const seen = new Set<string>();
    lines = lines.filter((l) => {
      const key = opts.caseInsensitiveDedupe ? l.toLowerCase() : l;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  if (opts.sortLines === 'asc') {
    lines = [...lines].sort((a, b) => a.localeCompare(b));
  } else if (opts.sortLines === 'desc') {
    lines = [...lines].sort((a, b) => b.localeCompare(a));
  }

  return lines.join('\n');
}

export function formatCss(input: string, mode: 'beautify' | 'minify'): string {
  if (mode === 'minify') {
    return input
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ')
      .replace(/\s*([{}:;,])\s*/g, '$1')
      .replace(/;}/g, '}')
      .trim();
  }
  const clean = input
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,])\s*/g, '$1')
    .trim();
  let indent = 0;
  let out = '';
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '{') {
      indent++;
      out += ' {\n' + '  '.repeat(indent);
    } else if (ch === '}') {
      indent = Math.max(0, indent - 1);
      out = out.trimEnd() + '\n' + '  '.repeat(indent) + '}\n' + (indent === 0 ? '\n' : '  '.repeat(indent));
    } else if (ch === ';') {
      out += ';\n' + '  '.repeat(indent);
    } else if (ch === ':') {
      out += ': ';
    } else if (ch === ',') {
      out += ', ';
    } else {
      out += ch;
    }
  }
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

const SQL_CLAUSES = [
  'SELECT',
  'FROM',
  'WHERE',
  'GROUP BY',
  'ORDER BY',
  'HAVING',
  'LIMIT',
  'OFFSET',
  'INNER JOIN',
  'LEFT JOIN',
  'RIGHT JOIN',
  'FULL JOIN',
  'JOIN',
  'ON',
  'INSERT INTO',
  'VALUES',
  'UPDATE',
  'SET',
  'DELETE FROM',
  'UNION ALL',
  'UNION',
  'AND',
  'OR',
];

export function formatSql(input: string, mode: 'beautify' | 'minify'): string {
  const collapsed = input.replace(/\s+/g, ' ').trim();
  if (mode === 'minify') return collapsed;
  let formatted = collapsed;
  for (const kw of SQL_CLAUSES) {
    const re = new RegExp(`\\b${kw.replace(/\s+/g, '\\s+')}\\b`, 'gi');
    formatted = formatted.replace(re, (m) => {
      const upper = m.replace(/\s+/g, ' ').toUpperCase();
      return upper === 'AND' || upper === 'OR' ? `\n  ${upper}` : `\n${upper}`;
    });
  }
  return formatted
    .replace(/,\s*/g, ',\n  ')
    .replace(/^\n+/, '')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function rgbToHsl(
  r: number,
  g: number,
  b: number,
): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export async function shaHash(
  data: ArrayBuffer | string,
  algorithm: 'SHA-256' | 'SHA-512' | 'SHA-1' = 'SHA-256',
): Promise<string> {
  const buffer =
    typeof data === 'string' ? new TextEncoder().encode(data).buffer : data;
  const digest = await crypto.subtle.digest(algorithm, buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
