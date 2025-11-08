import { describe, expect, it } from 'vitest';
import { computeBackoffMs } from './retry';

describe('computeBackoffMs', () => {
  it('returns base delay for first retry (attempt 1)', () => {
    const result = computeBackoffMs(1);
    expect(result).toBe(1000); // RETRY_BASE_DELAY_MS
  });

  it('doubles delay for second retry (attempt 2)', () => {
    const result = computeBackoffMs(2);
    expect(result).toBe(2000); // 1000 * 2^1
  });

  it('quadruples delay for third retry (attempt 3)', () => {
    const result = computeBackoffMs(3);
    expect(result).toBe(4000); // 1000 * 2^2
  });

  it('respects maximum delay limit', () => {
    // Calculate how many attempts needed to exceed max delay
    // Max delay is 15000ms, base is 1000ms
    // 1000 * 2^(n-1) > 15000
    // 2^(n-1) > 15
    // n-1 > ~3.9, so n > 4.9
    // So attempt 5 should hit the limit: 1000 * 2^4 = 16000 > 15000
    const result = computeBackoffMs(5);
    expect(result).toBe(15000); // RETRY_MAX_DELAY_MS
  });

  it('handles attempt 0 (should not happen in practice)', () => {
    const result = computeBackoffMs(0);
    expect(result).toBe(1000); // Still base delay
  });

  it('handles large attempt numbers', () => {
    const result = computeBackoffMs(100);
    expect(result).toBe(15000); // Always capped at max
  });
});
