import type { AddressInfo } from 'node:net';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from './server.js';

let baseUrl = '';
let server: ReturnType<typeof app.listen>;

beforeAll(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('BitsFlow AI Backend HTTP endpoints', () => {
  it('returns /health and /api/ai/capabilities with watermark & bg removal enabled', async () => {
    const h = await fetch(`${baseUrl}/health`);
    expect(h.status).toBe(200);
    const hJson = (await h.json()) as { ok: boolean; service: string };
    expect(hJson.ok).toBe(true);
    expect(hJson.service).toBe('bitsflow-ai-backend');

    const c = await fetch(`${baseUrl}/api/ai/capabilities`);
    expect(c.status).toBe(200);
    const cJson = (await c.json()) as {
      ok: boolean;
      features: { watermarkRemoval: { enabled: boolean }; backgroundRemoval: { enabled: boolean } };
    };
    expect(cJson.ok).toBe(true);
    expect(cJson.features.backgroundRemoval.enabled).toBe(true);
    expect(cJson.features.watermarkRemoval.enabled).toBe(true);
  });

  it('removes a masked watermark via POST /api/ai/remove-watermark cleanly in RAM', async () => {
    const imgBuf = await sharp({
      create: { width: 24, height: 24, channels: 4, background: { r: 70, g: 130, b: 190, alpha: 1 } },
    })
      .png()
      .toBuffer();

    const maskBuf = await sharp({
      create: { width: 24, height: 24, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } },
    })
      .extract({ left: 0, top: 0, width: 6, height: 6 })
      .extend({
        top: 9,
        bottom: 9,
        left: 9,
        right: 9,
        background: { r: 0, g: 0, b: 0, alpha: 1 },
      })
      .png()
      .toBuffer();

    const form = new FormData();
    form.append('image', new Blob([imgBuf], { type: 'image/png' }), 'photo.png');
    form.append('mask', new Blob([maskBuf], { type: 'image/png' }), 'mask.png');

    const res = await fetch(`${baseUrl}/api/ai/remove-watermark`, {
      method: 'POST',
      body: form,
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('image/png');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('x-model-used')).toBe('pyramid-telea-inpaint');

    const outPng = Buffer.from(await res.arrayBuffer());
    const meta = await sharp(outPng).metadata();
    expect(meta.width).toBe(24);
    expect(meta.height).toBe(24);
  });

  it('removes background cleanly via multipart POST /api/ai/remove-background', async () => {
    const imgBuf = await sharp({
      create: { width: 120, height: 80, channels: 4, background: { r: 230, g: 235, b: 250, alpha: 1 } },
    })
      .png()
      .toBuffer();

    const form = new FormData();
    form.append('image', new Blob([imgBuf], { type: 'image/png' }), 'banner.png');
    form.append('tier', 'medium');

    const res = await fetch(`${baseUrl}/api/ai/remove-background`, {
      method: 'POST',
      body: form,
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('image/png');
    expect(['u2netp-320', 'rmbg-1.4-quantized']).toContain(res.headers.get('x-model-used'));
    const outPng = Buffer.from(await res.arrayBuffer());
    const meta = await sharp(outPng).metadata();
    expect(meta.width).toBe(120);
    expect(meta.height).toBe(80);
  }, 30_000);
});
