export type QrMode = 'text' | 'wifi' | 'upi' | 'vcard';

export interface WifiPayloadInput {
  ssid: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  password?: string;
  hidden?: boolean;
}

export interface UpiPayloadInput {
  vpa: string;
  name: string;
  amount?: string;
  note?: string;
}

export interface VCardPayloadInput {
  fullName: string;
  org?: string;
  phone?: string;
  email?: string;
  website?: string;
}

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"'])/g, '\\$1');
}

export function buildWifiQrPayload(input: WifiPayloadInput): string {
  const ssid = input.ssid.trim();
  if (!ssid) return '';
  const enc = input.encryption;
  const pass = enc === 'nopass' ? '' : input.password ?? '';
  const parts = [
    `T:${enc}`,
    `S:${escapeWifiField(ssid)}`,
    ...(pass ? [`P:${escapeWifiField(pass)}`] : []),
    ...(input.hidden ? ['H:true'] : []),
  ];
  return `WIFI:${parts.join(';')};;`;
}

export function buildUpiQrPayload(input: UpiPayloadInput): string {
  const vpa = input.vpa.trim();
  const name = input.name.trim();
  if (!vpa) return '';

  const params = new URLSearchParams();
  params.set('pa', vpa);
  if (name) params.set('pn', name);
  const numericAmount = Number(input.amount?.trim());
  if (input.amount?.trim() && Number.isFinite(numericAmount) && numericAmount > 0) {
    params.set('am', numericAmount.toFixed(2));
  }
  if (input.note?.trim()) {
    params.set('tn', input.note.trim());
  }
  params.set('cu', 'INR');
  return `upi://pay?${params.toString()}`;
}

export function buildVCardQrPayload(input: VCardPayloadInput): string {
  const fullName = input.fullName.trim();
  if (!fullName) return '';
  const cleanLine = (val?: string) => (val ?? '').replace(/[\r\n]+/g, ' ').trim();
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${cleanLine(fullName)}`,
    `N:${cleanLine(fullName)};;;;`,
    ...(cleanLine(input.org) ? [`ORG:${cleanLine(input.org)}`] : []),
    ...(cleanLine(input.phone) ? [`TEL;TYPE=CELL:${cleanLine(input.phone)}`] : []),
    ...(cleanLine(input.email) ? [`EMAIL:${cleanLine(input.email)}`] : []),
    ...(cleanLine(input.website) ? [`URL:${cleanLine(input.website)}`] : []),
    'END:VCARD',
  ];
  return lines.join('\n');
}

/**
 * Accepts only explicit http/https URLs before rendering a clickable link
 * from a scanned QR code payload, blocking javascript:/data:/file: URIs.
 */
export function safeExternalHttpUrl(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}
