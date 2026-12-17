/**
 * Pure PDF page range parsing, formatting, and safe error mapping utilities.
 */

export function parseRangeGroups(
  input: string,
  pageCount: number,
  allowMultipleGroups = true,
): number[][] {
  const rawGroups = allowMultipleGroups
    ? input
        .split(';')
        .map((g) => g.trim())
        .filter(Boolean)
    : [input.trim()].filter(Boolean);

  if (!rawGroups.length) {
    throw new Error(
      'Enter at least one page number or range (for example: 1-3, 5).',
    );
  }

  const result: number[][] = [];
  for (const group of rawGroups) {
    const parts = group
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    if (!parts.length) {
      throw new Error(`Invalid empty range group in "${group}".`);
    }
    const indices: number[] = [];
    for (const part of parts) {
      const match = part.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
      if (!match) {
        throw new Error(
          `Invalid range "${part}". Use page numbers like 2 or 2-5.`,
        );
      }
      const start = Number(match[1]);
      const end = match[2] ? Number(match[2]) : start;
      if (start < 1 || end < start || end > pageCount) {
        throw new Error(
          `Range "${part}" is outside the document bounds (1–${pageCount}).`,
        );
      }
      for (let p = start; p <= end; p++) {
        indices.push(p - 1);
      }
    }
    result.push(Array.from(new Set(indices)).sort((a, b) => a - b));
  }
  return result;
}

export function parseSingleRangeList(
  input: string,
  pageCount: number,
): number[] {
  const trimmed = input.trim();
  if (!trimmed) {
    return Array.from({ length: pageCount }, (_, i) => i);
  }
  const normalized = trimmed.replace(/;/g, ',');
  const [indices] = parseRangeGroups(normalized, pageCount, false);
  return indices;
}

export function oneBasedSetToRangeString(pages: Iterable<number>): string {
  const nums = Array.from(new Set(pages)).sort((a, b) => a - b);
  if (!nums.length) return '';
  const parts: string[] = [];
  let start = nums[0];
  let prev = nums[0];
  for (let i = 1; i <= nums.length; i++) {
    const cur = nums[i];
    if (cur === prev + 1) {
      prev = cur;
      continue;
    }
    parts.push(start === prev ? `${start}` : `${start}-${prev}`);
    start = cur;
    prev = cur;
  }
  return parts.join('; ');
}

export function friendlyPdfError(err: unknown): string {
  const msg = err instanceof Error ? err.message : '';
  if (/encrypted|password/i.test(msg)) {
    return 'This PDF is password-protected or encrypted. Unlock it before processing.';
  }
  if (
    /safety limit|header|invalid range|outside the document|empty|cannot remove/i.test(
      msg,
    )
  ) {
    return msg;
  }
  return 'Could not process this PDF. The file may be corrupted or use an unsupported PDF feature.';
}

/**
 * Normalizes common Unicode punctuation/currency characters and strips characters
 * outside WinAnsi so pdf-lib StandardFonts never throw encoding errors.
 */
export function toPdfWinAnsiSafe(text: string): string {
  return text
    .replace(/₹/g, 'INR ')
    .replace(/€/g, 'EUR ')
    .replace(/£/g, 'GBP ')
    .replace(/[—–]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/•/g, '*')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF]/gu, '?');
}
