export interface CloudAiCapabilities {
  ok: boolean;
  statelessMemoryOnly: boolean;
  features: {
    backgroundRemoval: {
      enabled: boolean;
      modelTier: 'small' | 'medium';
      maxDimensionPx: number;
      maxUploadBytes: number;
    };
    watermarkRemoval?: {
      enabled: boolean;
      maxDimensionPx: number;
      maxUploadBytes: number;
    };
    ocr: {
      enabled: boolean;
      languages: string[];
      maxDimensionPx: number;
    };
  };
  queue?: {
    active: number;
    queued: number;
    maxConcurrency: number;
  };
}

export interface CloudOcrResponse {
  text: string;
  confidence: number;
  wordsCount: number;
  processingMs: number;
}

const DEFAULT_PROD_API = 'https://api.bitsflow.in';
const DEFAULT_DEV_API = 'http://127.0.0.1:7860';

export function getCloudAiBaseUrl(): string {
  const configured = (import.meta.env.VITE_AI_API_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  return import.meta.env.PROD ? DEFAULT_PROD_API : DEFAULT_DEV_API;
}

export function isCloudAiConfigured(): boolean {
  return (import.meta.env.VITE_AI_API_URL || '').trim().length > 0;
}

export async function fetchCloudAiCapabilities(
  signal?: AbortSignal,
): Promise<CloudAiCapabilities | null> {
  const base = getCloudAiBaseUrl();
  if (!base) return null;

  try {
    const res = await fetch(`${base}/api/ai/capabilities`, {
      method: 'GET',
      cache: 'no-store',
      signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as CloudAiCapabilities;
  } catch {
    return null;
  }
}

export async function removeBackgroundViaCloud(
  file: File,
  tier: 'small' | 'medium' = 'small',
  signal?: AbortSignal,
): Promise<{ blob: Blob; modelUsed: string; processingMs: number }> {
  const base = getCloudAiBaseUrl();
  const form = new FormData();
  form.append('image', file);
  form.append('tier', tier);

  const res = await fetch(`${base}/api/ai/remove-background`, {
    method: 'POST',
    body: form,
    signal,
  });

  if (!res.ok) {
    let errMsg = `Cloud AI responded with ${res.status}`;
    try {
      const json = (await res.json()) as { error?: string };
      if (json.error) errMsg = json.error;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(errMsg);
  }

  const blob = await res.blob();
  const modelUsed = res.headers.get('X-Model-Used') || tier;
  const processingMs = Number(res.headers.get('X-Processing-Ms') || '0');
  return { blob, modelUsed, processingMs };
}

export async function removeWatermarkViaCloud(
  imageFile: File,
  maskBlob: Blob,
  signal?: AbortSignal,
): Promise<{ blob: Blob; modelUsed: string; processingMs: number }> {
  const base = getCloudAiBaseUrl();
  const form = new FormData();
  form.append('image', imageFile);
  form.append('mask', maskBlob, 'mask.png');

  const res = await fetch(`${base}/api/ai/remove-watermark`, {
    method: 'POST',
    body: form,
    signal,
  });

  if (!res.ok) {
    let errMsg = `Cloud AI responded with ${res.status}`;
    try {
      const json = (await res.json()) as { error?: string };
      if (json.error) errMsg = json.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  const blob = await res.blob();
  const modelUsed = res.headers.get('X-Model-Used') || 'inpaint';
  const processingMs = Number(res.headers.get('X-Processing-Ms') || '0');
  return { blob, modelUsed, processingMs };
}

export async function extractTextViaCloudOcr(
  imageBlob: Blob,
  lang = 'eng',
  signal?: AbortSignal,
): Promise<CloudOcrResponse> {
  const base = getCloudAiBaseUrl();
  const form = new FormData();
  form.append('image', imageBlob, 'page.png');
  form.append('lang', lang);

  const res = await fetch(`${base}/api/ai/ocr`, {
    method: 'POST',
    body: form,
    signal,
  });

  if (!res.ok) {
    let errMsg = `OCR backend responded with ${res.status}`;
    try {
      const json = (await res.json()) as { error?: string };
      if (json.error) errMsg = json.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  return (await res.json()) as CloudOcrResponse;
}
