export class QueueFullError extends Error {
  constructor(message = 'AI worker queue is temporarily full. Please retry shortly.') {
    super(message);
    this.name = 'QueueFullError';
  }
}

export class JobTimeoutError extends Error {
  constructor(message = 'AI processing timed out under current CPU load.') {
    super(message);
    this.name = 'JobTimeoutError';
  }
}

interface PendingTask<T> {
  fn: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

export interface QueueStats {
  active: number;
  queued: number;
  maxConcurrency: number;
  maxQueueLength: number;
  completed: number;
  rejected: number;
}

/**
 * Bounded single-lane FIFO execution queue designed specifically for 0.5 vCPU / 512 MB RAM containers.
 * Prevents simultaneous ONNX/Tesseract runs from thrashing CPU cores or causing OOM kills.
 */
export class BoundedAiQueue {
  private active = 0;
  private completed = 0;
  private rejected = 0;
  private readonly pending: PendingTask<unknown>[] = [];

  constructor(
    private readonly maxConcurrency = 1,
    private readonly maxQueueLength = 5,
    private readonly defaultTimeoutMs = 45_000,
  ) {}

  getStats(): QueueStats {
    return {
      active: this.active,
      queued: this.pending.length,
      maxConcurrency: this.maxConcurrency,
      maxQueueLength: this.maxQueueLength,
      completed: this.completed,
      rejected: this.rejected,
    };
  }

  enqueue<T>(fn: () => Promise<T>, timeoutMs = this.defaultTimeoutMs): Promise<T> {
    if (this.active >= this.maxConcurrency && this.pending.length >= this.maxQueueLength) {
      this.rejected++;
      return Promise.reject(new QueueFullError());
    }

    return new Promise<T>((resolve, reject) => {
      const wrapped = async (): Promise<T> => {
        let timer: NodeJS.Timeout | null = null;
        try {
          return await Promise.race([
            fn(),
            new Promise<never>((_, rej) => {
              timer = setTimeout(() => rej(new JobTimeoutError()), timeoutMs);
            }),
          ]);
        } finally {
          if (timer) clearTimeout(timer);
        }
      };

      this.pending.push({
        fn: wrapped,
        resolve: resolve as (v: unknown) => void,
        reject,
      });
      this.pump();
    });
  }

  private pump(): void {
    while (this.active < this.maxConcurrency && this.pending.length > 0) {
      const next = this.pending.shift();
      if (!next) break;
      this.active++;
      next
        .fn()
        .then((res) => {
          this.completed++;
          next.resolve(res);
        })
        .catch((err) => {
          next.reject(err);
        })
        .finally(() => {
          this.active--;
          this.pump();
        });
    }
  }
}

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSec: number;
  remaining: number;
}

/**
 * Lightweight in-memory sliding-window IP rate limiter (zero external Redis dependency).
 */
export class InMemoryRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly windowMs = 60_000,
    private readonly maxRequests = 24,
  ) {}

  check(key: string, now = Date.now()): RateLimitDecision {
    const cutoff = now - this.windowMs;
    const recent = (this.hits.get(key) || []).filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      this.hits.set(key, recent);
      const oldest = recent[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      return { allowed: false, retryAfterSec, remaining: 0 };
    }

    recent.push(now);
    this.hits.set(key, recent);

    // Opportunistic map cleanup to prevent unbounded key growth
    if (this.hits.size > 2000) {
      for (const [k, stamps] of this.hits.entries()) {
        if (stamps.every((s) => s <= cutoff)) this.hits.delete(k);
      }
    }

    return {
      allowed: true,
      retryAfterSec: 0,
      remaining: Math.max(0, this.maxRequests - recent.length),
    };
  }
}
