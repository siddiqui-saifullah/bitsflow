import { describe, expect, it } from 'vitest';
import { computeTextStats } from './devTextUtils';
import { getTopToolsByTelemetry, ToolTelemetryMap } from './toolAnalytics';

describe('Word counter readability & character checks', () => {
  it('calculates Flesch readability score and avg sentence length for multi-word copy', () => {
    const sample =
      'BitsFlow keeps your PDF and image files fast and private. Tools run locally in the browser without uploading files.';
    const stats = computeTextStats(sample);
    expect(stats.words).toBe(19);
    expect(stats.sentences).toBe(2);
    expect(stats.avgWordsPerSentence).toBe(9.5);
    expect(stats.readabilityScore).not.toBeNull();
    expect(stats.readabilityScore!).toBeGreaterThan(35);
    expect(stats.readabilityScore!).toBeLessThanOrEqual(100);
  });

  it('returns null readability for fewer than 5 words', () => {
    const stats = computeTextStats('Hello world');
    expect(stats.readabilityScore).toBeNull();
    expect(stats.readabilityLabel).toBe('Add 5+ words');
  });
});

describe('Privacy-safe tool telemetry ranking', () => {
  it('orders tools by weighted completions and opens', () => {
    const sample: ToolTelemetryMap = {
      compress: { opens: 2, starts: 2, successes: 2, errors: 0, lastUsedAt: 100 },
      merge: { opens: 5, starts: 1, successes: 0, errors: 0, lastUsedAt: 200 },
      'pdf-to-word': { opens: 4, starts: 4, successes: 4, errors: 0, lastUsedAt: 300 },
    };
    const ranked = getTopToolsByTelemetry(sample, 3);
    expect(ranked[0]).toBe('pdf-to-word');
    expect(ranked[1]).toBe('compress');
    expect(ranked[2]).toBe('merge');
  });
});
