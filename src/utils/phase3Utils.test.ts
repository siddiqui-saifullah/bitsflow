import { describe, expect, it } from 'vitest';
import {
  computeBatchRenames,
  computeExpenseSettlements,
  computeInvoiceTotals,
  decryptBytesAesGcm,
  encryptBytesAesGcm,
} from './phase3Utils';

describe('AES-256-GCM File Vault envelope', () => {
  it('encrypts and decrypts file bytes and restores original filename metadata', async () => {
    const plain = new TextEncoder().encode('Confidential PDF bytes 12345');
    const encrypted = await encryptBytesAesGcm(plain, 'StrongPass!2026', {
      originalName: 'secret-report.txt',
      mimeType: 'text/plain',
    });

    expect(new TextDecoder().decode(encrypted.slice(0, 6))).toBe('BFENC1');

    const restored = await decryptBytesAesGcm(encrypted, 'StrongPass!2026');
    expect(restored.meta.originalName).toBe('secret-report.txt');
    expect(new TextDecoder().decode(restored.data)).toBe(
      'Confidential PDF bytes 12345',
    );

    await expect(
      decryptBytesAesGcm(encrypted, 'WrongPassphrase'),
    ).rejects.toThrow(/Incorrect passphrase/i);
  });
});

describe('Expense splitter settlements', () => {
  it('computes minimum settlement transfers accurately', () => {
    const res = computeExpenseSettlements(
      ['Asha', 'Ravi', 'Kabir'],
      [
        {
          id: '1',
          description: 'Hotel',
          paidBy: 'Asha',
          amount: 3000,
          splitAmong: ['Asha', 'Ravi', 'Kabir'],
        },
      ],
    );
    expect(res.totalSpent).toBe(3000);
    expect(res.transfers).toEqual([
      { from: 'Ravi', to: 'Asha', amount: 1000 },
      { from: 'Kabir', to: 'Asha', amount: 1000 },
    ]);
  });
});

describe('Batch file renamer & invoice totals', () => {
  it('applies prefix, find/replace, sequence, and deduplication safely', () => {
    const renamed = computeBatchRenames(
      ['Photo One.JPG', 'Photo One.JPG', 'notes.txt'],
      {
        prefix: '2026-',
        find: ' ',
        replace: '_',
        addSequence: true,
        lowercase: true,
      },
    );
    expect(renamed).toEqual([
      '2026-photo_one-01.jpg',
      '2026-photo_one-02.jpg',
      '2026-notes-03.txt',
    ]);

    const traversalSafe = computeBatchRenames(['report.pdf', 'CON.pdf'], {
      prefix: '../../',
      addSequence: false,
    });
    expect(traversalSafe[0]).not.toContain('..');
    expect(traversalSafe[0]).not.toContain('/');
    expect(traversalSafe[1]).not.toBe('CON.pdf');
  });

  it('computes invoice subtotal, discount, tax, and grand total', () => {
    const totals = computeInvoiceTotals(
      [
        { id: '1', description: 'Work', qty: 2, rate: 500 },
      ],
      18,
      10,
    );
    expect(totals.subtotal).toBe(1000);
    expect(totals.discount).toBe(100);
    expect(totals.taxable).toBe(900);
    expect(totals.taxAmount).toBe(162);
    expect(totals.grandTotal).toBe(1062);
  });
});
