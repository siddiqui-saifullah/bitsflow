import { afterEach, describe, expect, it } from 'vitest';
import {
  buildUpiQrPayload,
  buildVCardQrPayload,
  buildWifiQrPayload,
  safeExternalHttpUrl,
} from './qrUtils';
import {
  clearStagedFiles,
  consumeStagedFiles,
  stageFilesForTool,
} from './toolChain';

describe('qrUtils payload builders & safety', () => {
  it('builds escaped Wi-Fi QR payloads correctly', () => {
    expect(
      buildWifiQrPayload({
        ssid: 'Office;Net:1',
        encryption: 'WPA',
        password: 'pass\\word',
        hidden: true,
      }),
    ).toBe('WIFI:T:WPA;S:Office\\;Net\\:1;P:pass\\\\word;H:true;;');

    expect(
      buildWifiQrPayload({
        ssid: '',
        encryption: 'WPA',
      }),
    ).toBe('');
  });

  it('builds standard UPI payment URIs with INR currency and optional amount', () => {
    const uri = buildUpiQrPayload({
      vpa: 'store@okaxis',
      name: 'Grawity Store',
      amount: '250',
      note: 'Order 42',
    });
    expect(uri).toContain('upi://pay?');
    expect(uri).toContain('pa=store%40okaxis');
    expect(uri).toContain('am=250.00');
    expect(uri).toContain('cu=INR');
  });

  it('builds vCard 3.0 contact payloads cleanly', () => {
    const vcard = buildVCardQrPayload({
      fullName: 'Aarav Verma',
      org: 'Grawity',
      phone: '+91 9876543210',
      email: 'aarav@example.com',
    });
    expect(vcard).toContain('BEGIN:VCARD');
    expect(vcard).toContain('VERSION:3.0');
    expect(vcard).toContain('FN:Aarav Verma');
    expect(vcard).toContain('ORG:Grawity');
    expect(vcard).toContain('END:VCARD');
  });

  it('allows only http/https QR links and blocks dangerous URI schemes', () => {
    expect(safeExternalHttpUrl('https://bitsflow.in/tools/qr-code-generator-scanner')).toBe(
      'https://bitsflow.in/tools/qr-code-generator-scanner',
    );
    expect(safeExternalHttpUrl('http://example.com')).toBe('http://example.com/');
    expect(safeExternalHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeExternalHttpUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeExternalHttpUrl('file:///etc/passwd')).toBeNull();
  });
});

describe('toolChain in-memory workflow handoff', () => {
  afterEach(() => {
    clearStagedFiles();
  });

  it('stages files per target tool ID and clears immediately on consume', () => {
    const f1 = new File(['abc'], 'page-1.png', { type: 'image/png' });
    stageFilesForTool('image-studio', [f1], 'PDF to Images');

    const firstRead = consumeStagedFiles('image-studio');
    expect(firstRead).not.toBeNull();
    expect(firstRead?.files).toHaveLength(1);
    expect(firstRead?.files[0].name).toBe('page-1.png');
    expect(firstRead?.sourceLabel).toBe('PDF to Images');

    // Second consume must return null (one-shot consumption)
    expect(consumeStagedFiles('image-studio')).toBeNull();
  });
});
