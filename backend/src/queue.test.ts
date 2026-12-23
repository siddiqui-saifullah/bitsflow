import { describe, expect, it } from 'vitest';
import {
  BoundedAiQueue,
  InMemoryRateLimiter,
  JobTimeoutError,
  QueueFullError,
} from './queue.js';

describe('BoundedAiQueue & InMemoryRateLimiter', () => {
  it('runs jobs strictly sequentially at maxConcurrency=1 and rejects overflow', async () => {
    const queue = new BoundedAiQueue(1, 1, 2000);
    let running = 0;
    let peak = 0;

    const slowJob = () =>
      queue.enqueue(async () => {
        running++;
        peak = Math.max(peak, running);
        await new Promise((r) => setTimeout(r, 35));
        running--;
        return 'ok';
      });

    const p1 = slowJob();
    const p2 = slowJob(); // occupies queue slot 1 of 1
    await expect(slowJob()).rejects.toBeInstanceOf(QueueFullError);

    expect(await Promise.all([p1, p2])).toEqual(['ok', 'ok']);
    expect(peak).toBe(1);
    expect(queue.getStats().rejected).toBe(1);
    expect(queue.getStats().completed).toBe(2);
  });

  it('rejects jobs exceeding timeout cleanly', async () => {
    const queue = new BoundedAiQueue(1, 2, 30);
    await expect(
      queue.enqueue(() => new Promise((resolve) => setTimeout(() => resolve('late'), 120))),
    ).rejects.toBeInstanceOf(JobTimeoutError);
  });

  it('enforces per-key sliding rate limits', () => {
    const limiter = new InMemoryRateLimiter(1000, 2);
    expect(limiter.check('1.2.3.4', 100).allowed).toBe(true);
    expect(limiter.check('1.2.3.4', 200).allowed).toBe(true);
    const blocked = limiter.check('1.2.3.4', 300);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBe(1);
    expect(limiter.check('1.2.3.4', 1200).allowed).toBe(true);
  });
});
