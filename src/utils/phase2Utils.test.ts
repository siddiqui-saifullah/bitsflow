import { describe, expect, it } from 'vitest';
import {
  calculateAttendancePlan,
  calculateEmi,
  calculateGst,
  calculateSip,
  csvToJsonObjects,
  estimatePasswordStrength,
  generateSecurePassword,
  isSafeZipEntryPath,
  jsonArrayToCsv,
  parseCsv,
  redactSensitiveText,
} from './phase2Utils';

describe('Zip Slip path traversal guard', () => {
  it('accepts safe relative paths and rejects traversal/absolute paths', () => {
    expect(isSafeZipEntryPath('docs/report.pdf')).toBe(true);
    expect(isSafeZipEntryPath('../../etc/passwd')).toBe(false);
    expect(isSafeZipEntryPath('/etc/passwd')).toBe(false);
    expect(isSafeZipEntryPath('C:\\Windows\\System32\\cmd.exe')).toBe(false);
    expect(isSafeZipEntryPath('foo\0bar.txt')).toBe(false);
  });
});

describe('CSV parser and JSON conversions', () => {
  it('parses quoted CSV fields and converts CSV <-> JSON', () => {
    const csv = 'name,city\n"Sharma, Asha","New Delhi"\nRavi,Pune';
    expect(parseCsv(csv)).toEqual([
      ['name', 'city'],
      ['Sharma, Asha', 'New Delhi'],
      ['Ravi', 'Pune'],
    ]);

    const objs = csvToJsonObjects(csv);
    expect(objs).toEqual([
      { name: 'Sharma, Asha', city: 'New Delhi' },
      { name: 'Ravi', city: 'Pune' },
    ]);

    const backToCsv = jsonArrayToCsv(objs);
    expect(backToCsv).toContain('"Sharma, Asha"');

    const formulaCsv = jsonArrayToCsv([{ cmd: '=CMD()', safe: 'ok' }]);
    expect(formulaCsv).toContain("'=CMD()");
  });
});

describe('Security password generator & redactor', () => {
  it('generates passwords with requested length and character sets', () => {
    const pw = generateSecurePassword({
      length: 20,
      upper: true,
      lower: true,
      numbers: true,
      symbols: true,
    });
    expect(pw).toHaveLength(20);
    expect(estimatePasswordStrength(pw).entropyBits).toBeGreaterThan(90);
  });

  it('redacts emails, IPs, phones, and custom secrets', () => {
    const res = redactSensitiveText(
      'Mail a@b.in from 10.0.0.1 phone 9876543210 secretKey',
      {
        emails: true,
        phones: true,
        ipv4: true,
        cardsOrIds: false,
        customTerm: 'secretKey',
      },
    );
    expect(res.output).toContain('[REDACTED_EMAIL]');
    expect(res.output).toContain('[REDACTED_IP]');
    expect(res.output).toContain('[REDACTED_PHONE]');
    expect(res.output).toContain('[REDACTED]');
    expect(res.replacements).toBe(4);
  });
});

describe('Financial & student calculators', () => {
  it('computes GST, EMI, SIP, and attendance plans accurately', () => {
    const gst = calculateGst(1000, 18, 'exclusive');
    expect(gst.totalAmount).toBe(1180);
    expect(gst.cgst).toBe(90);
    expect(gst.sgst).toBe(90);

    const emi = calculateEmi(120000, 12, 12);
    expect(Math.round(emi.emi)).toBe(10662);

    const sip = calculateSip(1000, 0, 1);
    expect(sip.futureValue).toBe(12000);

    const attNeed = calculateAttendancePlan(10, 20, 75);
    expect(attNeed.classesNeeded).toBe(20);

    const attSkip = calculateAttendancePlan(18, 20, 75);
    expect(attSkip.canSkip).toBe(4);
  });
});
