import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiQueryClient, fetchApiQuery } from './queryClient';

afterEach(() => {
  apiQueryClient.clear();
  vi.useRealTimers();
});

describe('API query cache', () => {
  it('deduplicates concurrent requests and reuses a fresh result', async () => {
    const loader = vi.fn(async () => 42);
    const [first, second] = await Promise.all([
      fetchApiQuery(['test', 'overview'], loader, 1_000),
      fetchApiQuery(['test', 'overview'], loader, 1_000),
    ]);

    expect(first).toBe(42);
    expect(second).toBe(42);
    expect(loader).toHaveBeenCalledTimes(1);
    expect(await fetchApiQuery(['test', 'overview'], loader, 1_000)).toBe(42);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('refetches data after its stale time expires', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T12:00:00.000Z'));
    let calls = 0;
    const loader = async () => ++calls;

    expect(await fetchApiQuery(['test', 'ttl'], loader, 500)).toBe(1);
    vi.advanceTimersByTime(501);
    expect(await fetchApiQuery(['test', 'ttl'], loader, 500)).toBe(2);
  });

  it('clears cached API entries on explicit invalidation', async () => {
    await fetchApiQuery(['test', 'refresh'], async () => 'old', 10_000);
    apiQueryClient.clear();
    expect(await fetchApiQuery(['test', 'refresh'], async () => 'new', 10_000)).toBe('new');
  });
});
