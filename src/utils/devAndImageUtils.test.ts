import { describe, expect, it } from 'vitest';
import {
  cleanText,
  computeLineDiff,
  computeTextStats,
  decodeBase64Utf8,
  decodeJwt,
  encodeBase64Utf8,
  formatCss,
  formatSql,
  jsonToTypeScript,
  parseJsonWithPosition,
  rgbToHex,
  rgbToHsl,
  shaHash,
  slugify,
  transformCase,
} from './devTextUtils';
import { inspectImageMetadataMarkers } from './imageUtils';

describe('JSON parser and TypeScript generator', () => {
  it('parses valid JSON and reports position for syntax errors', () => {
    expect(parseJsonWithPosition('{"a": 1}')).toEqual({ ok: true, value: { a: 1 } });
    const bad = parseJsonWithPosition('{\n  "a": \n}');
    expect(bad.ok).toBe(false);
    expect(bad.error).toBeTruthy();
  });

  it('generates TypeScript interfaces with optional fields across object arrays', () => {
    const ts = jsonToTypeScript(
      {
        users: [
          { id: 1, name: 'Asha' },
          { id: 2, name: 'Ravi', admin: true },
        ],
      },
      'Workspace',
    );
    expect(ts).toContain('export interface Workspace');
    expect(ts).toContain('export interface UsersItem');
    expect(ts).toContain('admin?: boolean;');
  });
});

describe('Base64 UTF-8 and JWT decoder', () => {
  it('round-trips UTF-8 text in standard and URL-safe Base64', () => {
    const sample = 'BitsFlow · नमस्ते 🚀';
    expect(decodeBase64Utf8(encodeBase64Utf8(sample, false))).toBe(sample);
    expect(decodeBase64Utf8(encodeBase64Utf8(sample, true))).toBe(sample);
  });

  it('decodes JWT header and payload claims locally', () => {
    const header = encodeBase64Utf8(JSON.stringify({ alg: 'HS256', typ: 'JWT' }), true);
    const payload = encodeBase64Utf8(JSON.stringify({ sub: 'u_1', exp: 1893456000 }), true);
    const decoded = decodeJwt(`Bearer ${header}.${payload}.sig`);
    expect(decoded.header.alg).toBe('HS256');
    expect(decoded.payload.sub).toBe('u_1');
    expect(decoded.isExpired).toBe(false);
  });
});

describe('Diff, text stats, casing, and cleaners', () => {
  it('computes line-by-line LCS diff accurately', () => {
    const diff = computeLineDiff('a\nb\nc', 'a\nx\nc\nd');
    expect(diff.map((d) => `${d.type}:${d.text}`)).toEqual([
      'same:a',
      'removed:b',
      'added:x',
      'same:c',
      'added:d',
    ]);
  });

  it('computes word counts, cases, slugs, and cleaned lines', () => {
    const stats = computeTextStats('Hello world!\n\nHello BitsFlow.');
    expect(stats.words).toBe(4);
    expect(stats.paragraphs).toBe(2);
    expect(stats.topWords[0]).toEqual({ word: 'hello', count: 2 });

    expect(transformCase('hello_world_test', 'camel')).toBe('helloWorldTest');
    expect(transformCase('hello world', 'constant')).toBe('HELLO_WORLD');
    expect(slugify('Café & BitsFlow 2026!')).toBe('cafe-bitsflow-2026');

    expect(
      cleanText('  b  \n\n  a  \n  b  ', {
        trimLines: true,
        collapseSpaces: true,
        removeBlankLines: true,
        deduplicateLines: true,
        sortLines: 'asc',
      }),
    ).toBe('a\nb');
  });

  it('formats SQL and CSS and converts RGB colors', async () => {
    expect(formatSql('select id, name from users where active = 1', 'beautify')).toContain(
      'SELECT',
    );
    expect(formatCss('.btn { color: red; }', 'minify')).toBe('.btn{color:red}');
    expect(rgbToHex(81, 70, 229)).toBe('#5146E5');
    expect(rgbToHsl(255, 0, 0)).toEqual({ h: 0, s: 100, l: 50 });

    const hash = await shaHash('bitsflow', 'SHA-256');
    expect(hash).toHaveLength(64);
  });
});

describe('Image metadata marker inspection', () => {
  it('detects JPEG APP1 EXIF marker bytes', () => {
    const fakeJpeg = new Uint8Array([
      0xff, 0xd8, // SOI
      0xff, 0xe1, 0x00, 0x0a, // APP1 len 10
      0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // Exif\0\0
      0xff, 0xd9, // EOI
    ]);
    const info = inspectImageMetadataMarkers(fakeJpeg);
    expect(info.format).toBe('JPEG');
    expect(info.markersFound).toContain('EXIF (Camera / GPS)');
  });
});
