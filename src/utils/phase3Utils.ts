/**
 * Pure utilities for AES-256-GCM file encryption, expense settlements,
 * batch renaming, and invoice calculations.
 */

const ENVELOPE_MAGIC = new Uint8Array([0x42, 0x46, 0x45, 0x4e, 0x43, 0x31]); // "BFENC1"
const PBKDF2_ITERATIONS = 250_000;
const SALT_LEN = 16;
const IV_LEN = 12;

export interface EncryptedFileMetadata {
  originalName: string;
  mimeType: string;
}

async function deriveAesKey(
  password: string,
  salt: Uint8Array,
  usage: KeyUsage[],
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as Uint8Array<ArrayBuffer>,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    usage,
  );
}

/**
 * Encrypts raw bytes + original filename metadata using PBKDF2 + AES-256-GCM.
 */
export async function encryptBytesAesGcm(
  plainBytes: Uint8Array,
  password: string,
  meta: EncryptedFileMetadata,
): Promise<Uint8Array> {
  if (!password) {
    throw new Error('Enter a passphrase to encrypt this file.');
  }

  const salt = crypto.getRandomValues(new Uint8Array(SALT_LEN));
  const iv = crypto.getRandomValues(new Uint8Array(IV_LEN));
  const key = await deriveAesKey(password, salt, ['encrypt']);

  const metaBytes = new TextEncoder().encode(JSON.stringify(meta));
  if (metaBytes.length > 65535) {
    throw new Error('File metadata header exceeds supported size.');
  }

  // Pack [2-byte metaLen][metaBytes][plainBytes] inside the authenticated ciphertext
  const inner = new Uint8Array(2 + metaBytes.length + plainBytes.length);
  inner[0] = (metaBytes.length >> 8) & 0xff;
  inner[1] = metaBytes.length & 0xff;
  inner.set(metaBytes, 2);
  inner.set(plainBytes, 2 + metaBytes.length);

  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    inner,
  );
  const cipherBytes = new Uint8Array(cipherBuf);

  const envelope = new Uint8Array(
    ENVELOPE_MAGIC.length + SALT_LEN + IV_LEN + cipherBytes.length,
  );
  let offset = 0;
  envelope.set(ENVELOPE_MAGIC, offset);
  offset += ENVELOPE_MAGIC.length;
  envelope.set(salt, offset);
  offset += SALT_LEN;
  envelope.set(iv, offset);
  offset += IV_LEN;
  envelope.set(cipherBytes, offset);

  return envelope;
}

/**
 * Decrypts a BFENC1 envelope back to its original bytes and filename metadata.
 */
export async function decryptBytesAesGcm(
  envelope: Uint8Array,
  password: string,
): Promise<{ data: Uint8Array; meta: EncryptedFileMetadata }> {
  if (!password) {
    throw new Error('Enter the passphrase used to encrypt this file.');
  }
  const minLen = ENVELOPE_MAGIC.length + SALT_LEN + IV_LEN + 18;
  if (envelope.length < minLen) {
    throw new Error('This file is too short to be a valid BitsFlow encrypted archive.');
  }
  for (let i = 0; i < ENVELOPE_MAGIC.length; i++) {
    if (envelope[i] !== ENVELOPE_MAGIC[i]) {
      throw new Error('Unrecognized encrypted file header (expected BitsFlow .bfenc file).');
    }
  }

  let offset = ENVELOPE_MAGIC.length;
  const salt = envelope.slice(offset, offset + SALT_LEN);
  offset += SALT_LEN;
  const iv = envelope.slice(offset, offset + IV_LEN);
  offset += IV_LEN;
  const cipherBytes = envelope.slice(offset);

  const key = await deriveAesKey(password, salt, ['decrypt']);

  let plainBuf: ArrayBuffer;
  try {
    plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      cipherBytes,
    );
  } catch {
    throw new Error('Incorrect passphrase or corrupted/tampered encrypted file.');
  }

  const inner = new Uint8Array(plainBuf);
  if (inner.length < 2) {
    throw new Error('Decrypted payload is malformed.');
  }
  const metaLen = (inner[0] << 8) | inner[1];
  if (2 + metaLen > inner.length) {
    throw new Error('Decrypted metadata header is malformed.');
  }

  const metaJson = new TextDecoder().decode(inner.slice(2, 2 + metaLen));
  const meta = JSON.parse(metaJson) as EncryptedFileMetadata;
  const data = inner.slice(2 + metaLen);
  return { data, meta };
}

export interface GroupExpense {
  id: string;
  description: string;
  paidBy: string;
  amount: number;
  splitAmong: string[];
}

export interface SettlementTransfer {
  from: string;
  to: string;
  amount: number;
}

export function computeExpenseSettlements(
  participants: string[],
  expenses: GroupExpense[],
): {
  totalSpent: number;
  balances: Record<string, number>;
  transfers: SettlementTransfer[];
} {
  const balances: Record<string, number> = {};
  for (const p of participants) {
    balances[p] = 0;
  }

  let totalSpent = 0;
  for (const exp of expenses) {
    if (!Number.isFinite(exp.amount) || exp.amount <= 0) continue;
    const members = exp.splitAmong.filter((m) => m in balances);
    if (!members.length || !(exp.paidBy in balances)) continue;

    totalSpent += exp.amount;
    balances[exp.paidBy] += exp.amount;
    const share = exp.amount / members.length;
    for (const m of members) {
      balances[m] -= share;
    }
  }

  const debtors: { name: string; amt: number }[] = [];
  const creditors: { name: string; amt: number }[] = [];

  for (const [name, bal] of Object.entries(balances)) {
    const rounded = Math.round(bal * 100) / 100;
    balances[name] = rounded;
    if (rounded < -0.01) debtors.push({ name, amt: -rounded });
    else if (rounded > 0.01) creditors.push({ name, amt: rounded });
  }

  debtors.sort((a, b) => b.amt - a.amt);
  creditors.sort((a, b) => b.amt - a.amt);

  const transfers: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i];
    const c = creditors[j];
    const pay = Math.round(Math.min(d.amt, c.amt) * 100) / 100;
    if (pay > 0.01) {
      transfers.push({ from: d.name, to: c.name, amount: pay });
    }
    d.amt = Math.round((d.amt - pay) * 100) / 100;
    c.amt = Math.round((c.amt - pay) * 100) / 100;
    if (d.amt <= 0.01) i++;
    if (c.amt <= 0.01) j++;
  }

  return { totalSpent: Math.round(totalSpent * 100) / 100, balances, transfers };
}

export interface BatchRenameOptions {
  prefix?: string;
  suffix?: string;
  find?: string;
  replace?: string;
  addSequence?: boolean;
  startIndex?: number;
  lowercase?: boolean;
}

export function computeBatchRenames(
  filenames: string[],
  opts: BatchRenameOptions,
): string[] {
  const used = new Set<string>();
  const start = Math.max(1, Math.floor(opts.startIndex ?? 1));
  const padWidth = Math.max(2, String(start + filenames.length).length);

  return filenames.map((raw, idx) => {
    const dot = raw.lastIndexOf('.');
    const hasExt = dot > 0;
    let base = hasExt ? raw.slice(0, dot) : raw;
    let ext = hasExt ? raw.slice(dot) : '';

    if (opts.find) {
      base = base.split(opts.find).join(opts.replace ?? '');
    }
    if (opts.prefix) base = `${opts.prefix}${base}`;
    if (opts.suffix) base = `${base}${opts.suffix}`;
    if (opts.addSequence) {
      const seq = String(start + idx).padStart(padWidth, '0');
      base = base ? `${base}-${seq}` : seq;
    }
    if (opts.lowercase) {
      base = base.toLowerCase();
      ext = ext.toLowerCase();
    }

    // Strip path separators, traversal dots, and control chars for safe ZIP bundling
    // eslint-disable-next-line no-control-regex
    const safeBase = base
      .replace(/[\x00-\x1f<>:"/\\|?*]+/g, '_')
      .replace(/\.{2,}/g, '.')
      .replace(/^[.\s]+|[.\s]+$/g, '')
      .slice(0, 96);
    // eslint-disable-next-line no-control-regex
    const safeExt = ext.replace(/[\x00-\x1f<>:"/\\|?*]+/g, '').slice(0, 16);

    const cleanBase =
      !safeBase || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(safeBase)
        ? `file-${idx + 1}`
        : safeBase;
    let candidate = `${cleanBase}${safeExt}`;
    let dedupe = 2;
    while (used.has(candidate.toLowerCase())) {
      candidate = `${cleanBase}-${dedupe}${safeExt}`;
      dedupe++;
    }
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  qty: number;
  rate: number;
}

export function computeInvoiceTotals(
  items: InvoiceLineItem[],
  taxPct: number,
  discountPct = 0,
) {
  const subtotal = items.reduce(
    (sum, it) => sum + Math.max(0, it.qty) * Math.max(0, it.rate),
    0,
  );
  const discount = subtotal * (Math.max(0, Math.min(100, discountPct)) / 100);
  const taxable = Math.max(0, subtotal - discount);
  const taxAmount = taxable * (Math.max(0, taxPct) / 100);
  const grandTotal = taxable + taxAmount;
  return {
    subtotal,
    discount,
    taxable,
    taxAmount,
    grandTotal,
  };
}
