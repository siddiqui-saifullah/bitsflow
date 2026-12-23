function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export const AI_CONFIG = {
  port: parsePositiveInt(process.env.PORT, 7860),
  allowedOrigins: (
    process.env.ALLOWED_ORIGINS ||
    'https://bitsflow.in,https://www.bitsflow.in,https://api.bitsflow.in,http://localhost:5173,http://127.0.0.1:5173'
  )
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  maxUploadBytes: parsePositiveInt(process.env.MAX_UPLOAD_BYTES, 12 * 1024 * 1024),
  maxInputDimension: parsePositiveInt(process.env.AI_INPUT_MAX_DIM, 1024),
  maxInpaintDimension: parsePositiveInt(process.env.INPAINT_INPUT_MAX_DIM, 1600),
  maxOcrDimension: parsePositiveInt(process.env.OCR_INPUT_MAX_DIM, 1800),
  maxConcurrency: parsePositiveInt(process.env.MAX_CONCURRENT_AI_JOBS, 1),
  maxQueueLength: parsePositiveInt(process.env.MAX_QUEUE_LENGTH, 5),
  jobTimeoutMs: parsePositiveInt(process.env.JOB_TIMEOUT_MS, 45_000),
  idleWorkerTtlMs: parsePositiveInt(process.env.IDLE_WORKER_TTL_MS, 120_000),
  rateLimitWindowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 60_000),
  rateLimitMaxReq: parsePositiveInt(process.env.RATE_LIMIT_MAX_REQ, 24),
  bgModelTier: (process.env.BG_MODEL_TIER === 'medium' ? 'medium' : 'small') as 'small' | 'medium',
  trustProxy: process.env.TRUST_PROXY === 'true',
} as const;
