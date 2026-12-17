/**
 * Pure client-side utilities for Files/ZIP, CSV/JSON, Security, and Calculators.
 */

export const ZIP_SAFETY_LIMITS = {
  MAX_ENTRIES: 250,
  MAX_UNCOMPRESSED_BYTES: 150 * 1024 * 1024, // 150 MB Zip-bomb protection
  MAX_ENTRY_PREVIEW_BYTES: 5 * 1024 * 1024, // 5 MB text preview cap
} as const;

/**
 * Guards against Zip Slip path traversal and invalid archive entry names.
 */
export function isSafeZipEntryPath(entryPath: string): boolean {
  if (!entryPath || entryPath.includes('\0')) return false;
  const normalized = entryPath.replace(/\\/g, '/');
  if (normalized.startsWith('/') || /^[a-zA-Z]:/.test(normalized)) {
    return false;
  }
  const segments = normalized.split('/');
  if (segments.some((seg) => seg === '..')) return false;
  return true;
}

/**
 * RFC-4180 style CSV parser supporting quoted fields, embedded commas, and "" escapes.
 */
export function parseCsv(input: string, delimiter = ','): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

export function csvToJsonObjects(
  csvText: string,
  delimiter = ',',
): Record<string, string>[] {
  const rows = parseCsv(csvText, delimiter);
  if (rows.length < 2) return [];
  const headers = rows[0].map((h, idx) => h.trim() || `col_${idx + 1}`);
  return rows.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? '';
    });
    return obj;
  });
}

function escapeCsvCell(val: unknown): string {
  const raw = val === null || val === undefined ? '' : String(val);
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  const str = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function jsonArrayToCsv(input: unknown): string {
  if (!Array.isArray(input) || input.length === 0) {
    throw new Error('JSON must be a non-empty array of objects.');
  }
  const objs = input.filter(
    (x): x is Record<string, unknown> =>
      typeof x === 'object' && x !== null && !Array.isArray(x),
  );
  if (objs.length === 0) {
    throw new Error('JSON array must contain object items.');
  }
  const headers = Array.from(
    new Set(objs.flatMap((o) => Object.keys(o))),
  );
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...objs.map((o) => headers.map((h) => escapeCsvCell(o[h])).join(',')),
  ];
  return lines.join('\n');
}

export interface PasswordOptions {
  length: number;
  upper: boolean;
  lower: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeSimilar?: boolean;
}

function cryptoRandomInt(maxExclusive: number): number {
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % maxExclusive;
  }
}

export function generateSecurePassword(opts: PasswordOptions): string {
  let upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let lower = 'abcdefghijklmnopqrstuvwxyz';
  let numbers = '0123456789';
  const symbols = '!@#$%^&*()-_=+[]{};:,.<>?';

  if (opts.excludeSimilar) {
    upper = upper.replace(/[IO]/g, '');
    lower = lower.replace(/[lo]/g, '');
    numbers = numbers.replace(/[01]/g, '');
  }

  const pools: string[] = [];
  if (opts.upper) pools.push(upper);
  if (opts.lower) pools.push(lower);
  if (opts.numbers) pools.push(numbers);
  if (opts.symbols) pools.push(symbols);

  if (pools.length === 0) {
    throw new Error('Select at least one character group.');
  }

  const len = Math.max(4, Math.min(128, Math.round(opts.length)));
  const combined = pools.join('');
  const chars: string[] = [];

  // Ensure at least one character from each chosen pool when length allows
  for (let i = 0; i < pools.length && chars.length < len; i++) {
    const p = pools[i];
    chars.push(p[cryptoRandomInt(p.length)]);
  }
  while (chars.length < len) {
    chars.push(combined[cryptoRandomInt(combined.length)]);
  }

  // Fisher-Yates shuffle with CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

export function estimatePasswordStrength(password: string): {
  entropyBits: number;
  label: 'Very Weak' | 'Weak' | 'Fair' | 'Strong' | 'Very Strong';
  poolSize: number;
} {
  if (!password) {
    return { entropyBits: 0, label: 'Very Weak', poolSize: 0 };
  }
  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/[0-9]/.test(password)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(password)) pool += 32;
  const entropyBits = Math.round(password.length * Math.log2(Math.max(1, pool)));

  const label =
    entropyBits < 28
      ? 'Very Weak'
      : entropyBits < 45
        ? 'Weak'
        : entropyBits < 65
          ? 'Fair'
          : entropyBits < 85
            ? 'Strong'
            : 'Very Strong';

  return { entropyBits, label, poolSize: pool };
}

export interface RedactOptions {
  emails: boolean;
  phones: boolean;
  ipv4: boolean;
  cardsOrIds: boolean;
  customTerm?: string;
}

export function redactSensitiveText(
  input: string,
  opts: RedactOptions,
): { output: string; replacements: number } {
  let out = input;
  let replacements = 0;

  const replaceWithCount = (re: RegExp, mask: string) => {
    out = out.replace(re, () => {
      replacements++;
      return mask;
    });
  };

  if (opts.emails) {
    replaceWithCount(
      /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g,
      '[REDACTED_EMAIL]',
    );
  }
  if (opts.ipv4) {
    replaceWithCount(
      /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g,
      '[REDACTED_IP]',
    );
  }
  if (opts.cardsOrIds) {
    replaceWithCount(/\b(?:\d[ -]*?){12,19}\b/g, '[REDACTED_ID_OR_CARD]');
  }
  if (opts.phones) {
    replaceWithCount(
      /(?<!\d)(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4}(?!\d)/g,
      '[REDACTED_PHONE]',
    );
  }
  if (opts.customTerm && opts.customTerm.trim()) {
    const escaped = opts.customTerm
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    replaceWithCount(new RegExp(escaped, 'gi'), '[REDACTED]');
  }

  return { output: out, replacements };
}

export function calculateGst(
  amount: number,
  ratePct: number,
  mode: 'exclusive' | 'inclusive',
) {
  const safeAmt = Math.max(0, amount);
  const rate = Math.max(0, ratePct) / 100;
  if (mode === 'exclusive') {
    const gstAmount = safeAmt * rate;
    return {
      baseAmount: safeAmt,
      gstAmount,
      cgst: gstAmount / 2,
      sgst: gstAmount / 2,
      igst: gstAmount,
      totalAmount: safeAmt + gstAmount,
    };
  }
  const baseAmount = safeAmt / (1 + rate);
  const gstAmount = safeAmt - baseAmount;
  return {
    baseAmount,
    gstAmount,
    cgst: gstAmount / 2,
    sgst: gstAmount / 2,
    igst: gstAmount,
    totalAmount: safeAmt,
  };
}

export function calculateEmi(
  principal: number,
  annualRatePct: number,
  months: number,
) {
  const p = Math.max(0, principal);
  const n = Math.max(1, Math.round(months));
  const r = Math.max(0, annualRatePct) / 12 / 100;
  if (r === 0) {
    const emi = p / n;
    return { emi, totalPayable: p, totalInterest: 0 };
  }
  const factor = Math.pow(1 + r, n);
  const emi = (p * r * factor) / (factor - 1);
  const totalPayable = emi * n;
  return {
    emi,
    totalPayable,
    totalInterest: Math.max(0, totalPayable - p),
  };
}

export function calculateSip(
  monthlyInvestment: number,
  annualReturnPct: number,
  years: number,
) {
  const p = Math.max(0, monthlyInvestment);
  const n = Math.max(1, Math.round(years * 12));
  const r = Math.max(0, annualReturnPct) / 12 / 100;
  const invested = p * n;
  if (r === 0) {
    return { invested, futureValue: invested, gains: 0 };
  }
  const futureValue = p * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
  return {
    invested,
    futureValue,
    gains: Math.max(0, futureValue - invested),
  };
}

export function calculateAttendancePlan(
  attended: number,
  total: number,
  targetPct = 75,
) {
  const att = Math.max(0, Math.floor(attended));
  const tot = Math.max(att, Math.floor(total));
  const target = Math.max(1, Math.min(99, targetPct)) / 100;
  const currentPct = tot > 0 ? (att / tot) * 100 : 0;

  if (tot === 0) {
    return { currentPct: 0, classesNeeded: 0, canSkip: 0 };
  }

  if (att / tot >= target) {
    const canSkip = Math.max(0, Math.floor(att / target - tot));
    return { currentPct, classesNeeded: 0, canSkip };
  }

  const classesNeeded = Math.max(
    0,
    Math.ceil((target * tot - att) / (1 - target)),
  );
  return { currentPct, classesNeeded, canSkip: 0 };
}
