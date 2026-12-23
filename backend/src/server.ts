import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import multer from 'multer';
import {
  disposeBgSession,
  removeBackgroundFromBuffer,
} from './ai/bgRemoverService.js';
import { removeWatermarkFromBuffers } from './ai/inpaintService.js';
import { disposeOcrWorker, runCloudOcr } from './ai/ocrService.js';
import { AI_CONFIG } from './config.js';
import {
  BoundedAiQueue,
  InMemoryRateLimiter,
  JobTimeoutError,
  QueueFullError,
} from './queue.js';

const app = express();
if (AI_CONFIG.trustProxy) {
  app.set('trust proxy', 1);
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || AI_CONFIG.allowedOrigins.includes('*') || AI_CONFIG.allowedOrigins.includes(origin)) {
        cb(null, true);
        return;
      }
      cb(new Error('CORS origin blocked by backend policy.'));
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    exposedHeaders: ['X-Processing-Ms', 'X-Model-Used', 'X-Image-Width', 'X-Image-Height', 'Retry-After'],
  }),
);

// Stateless memory storage — uploaded buffers stay strictly in RAM and are never written to disk
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: AI_CONFIG.maxUploadBytes,
    files: 2,
  },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (allowed.includes(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Upload PNG, JPG, or WebP images only.'));
    }
  },
});

const aiQueue = new BoundedAiQueue(
  AI_CONFIG.maxConcurrency,
  AI_CONFIG.maxQueueLength,
  AI_CONFIG.jobTimeoutMs,
);
const rateLimiter = new InMemoryRateLimiter(
  AI_CONFIG.rateLimitWindowMs,
  AI_CONFIG.rateLimitMaxReq,
);

function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  const decision = rateLimiter.check(clientIp);
  if (!decision.allowed) {
    res.setHeader('Retry-After', String(decision.retryAfterSec));
    res.status(429).json({
      error: `Too many AI requests. Retry in ${decision.retryAfterSec}s.`,
    });
    return;
  }
  next();
}

app.get('/health', (_req: Request, res: Response) => {
  const mem = process.memoryUsage();
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    service: 'bitsflow-ai-backend',
    uptimeSec: Math.round(process.uptime()),
    memoryMb: Math.round(mem.rss / (1024 * 1024)),
    queue: aiQueue.getStats(),
  });
});

app.get('/api/ai/capabilities', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    statelessMemoryOnly: true,
    features: {
      backgroundRemoval: {
        enabled: true,
        modelTier: AI_CONFIG.bgModelTier,
        maxDimensionPx: AI_CONFIG.maxInputDimension,
        maxUploadBytes: AI_CONFIG.maxUploadBytes,
      },
      watermarkRemoval: {
        enabled: true,
        maxDimensionPx: AI_CONFIG.maxInpaintDimension,
        maxUploadBytes: AI_CONFIG.maxUploadBytes,
      },
      ocr: {
        enabled: true,
        languages: ['eng', 'hin', 'eng+hin'],
        maxDimensionPx: AI_CONFIG.maxOcrDimension,
      },
    },
    queue: aiQueue.getStats(),
  });
});

app.post(
  '/api/ai/remove-background',
  rateLimitMiddleware,
  upload.single('image'),
  async (req: Request, res: Response) => {
    if (!req.file?.buffer) {
      res.status(400).json({ error: 'Missing image upload field "image".' });
      return;
    }

    const tier = req.body?.tier === 'medium' ? 'medium' : 'small';
    const started = Date.now();

    try {
      const result = await aiQueue.enqueue(() =>
        removeBackgroundFromBuffer(req.file!.buffer, tier),
      );
      const elapsed = Date.now() - started;

      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Processing-Ms', String(elapsed));
      res.setHeader('X-Model-Used', result.modelUsed);
      res.setHeader('X-Image-Width', String(result.width));
      res.setHeader('X-Image-Height', String(result.height));
      res.send(result.pngBuffer);
    } catch (err) {
      if (err instanceof QueueFullError) {
        res.setHeader('Retry-After', '5');
        res.status(503).json({ error: err.message });
        return;
      }
      if (err instanceof JobTimeoutError) {
        res.status(504).json({ error: err.message });
        return;
      }
      const msg = err instanceof Error ? err.message : 'Background removal failed.';
      res.status(422).json({ error: msg });
    }
  },
);

app.post(
  '/api/ai/remove-watermark',
  rateLimitMiddleware,
  upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'mask', maxCount: 1 },
  ]),
  async (req: Request, res: Response) => {
    const files = req.files as Record<string, Express.Multer.File[]> | undefined;
    const imageFile = files?.image?.[0];
    const maskFile = files?.mask?.[0];

    if (!imageFile?.buffer || !maskFile?.buffer) {
      res.status(400).json({ error: 'Both "image" and "mask" PNG/JPG fields are required.' });
      return;
    }

    const started = Date.now();
    try {
      const result = await aiQueue.enqueue(() =>
        removeWatermarkFromBuffers(imageFile.buffer, maskFile.buffer),
      );
      const elapsed = Date.now() - started;

      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Processing-Ms', String(elapsed));
      res.setHeader('X-Model-Used', result.modelUsed);
      res.setHeader('X-Image-Width', String(result.width));
      res.setHeader('X-Image-Height', String(result.height));
      res.send(result.pngBuffer);
    } catch (err) {
      if (err instanceof QueueFullError) {
        res.setHeader('Retry-After', '5');
        res.status(503).json({ error: err.message });
        return;
      }
      if (err instanceof JobTimeoutError) {
        res.status(504).json({ error: err.message });
        return;
      }
      const msg = err instanceof Error ? err.message : 'Watermark removal failed.';
      res.status(422).json({ error: msg });
    }
  },
);

app.post(
  '/api/ai/ocr',
  rateLimitMiddleware,
  upload.single('image'),
  async (req: Request, res: Response) => {
    if (!req.file?.buffer) {
      res.status(400).json({ error: 'Missing image upload field "image".' });
      return;
    }

    const lang = typeof req.body?.lang === 'string' ? req.body.lang.trim() : 'eng';
    const started = Date.now();

    try {
      const result = await aiQueue.enqueue(() => runCloudOcr(req.file!.buffer, lang));
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ...result,
        processingMs: Date.now() - started,
      });
    } catch (err) {
      if (err instanceof QueueFullError) {
        res.setHeader('Retry-After', '5');
        res.status(503).json({ error: err.message });
        return;
      }
      if (err instanceof JobTimeoutError) {
        res.status(504).json({ error: err.message });
        return;
      }
      const msg = err instanceof Error ? err.message : 'OCR processing failed.';
      res.status(422).json({ error: msg });
    }
  },
);

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  res.status(400).json({ error: err.message || 'Invalid request payload.' });
});

export { app };

if (!process.env.VITEST) {
  const server = app.listen(AI_CONFIG.port, '0.0.0.0', () => {
    console.log(
      `[bitsflow-ai-backend] listening on 0.0.0.0:${AI_CONFIG.port} (concurrency=${AI_CONFIG.maxConcurrency}, model=${AI_CONFIG.bgModelTier})`,
    );
  });

  const shutdown = async () => {
    server.close();
    await Promise.allSettled([disposeBgSession(), disposeOcrWorker()]);
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());
}
