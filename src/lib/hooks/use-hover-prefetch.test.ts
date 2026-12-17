import { renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useHoverPrefetch } from './use-hover-prefetch';

afterEach(() => { vi.useRealTimers(); });

it('skips brief hover while scrolling and prefetches once when the pointer settles', () => {
  vi.useFakeTimers();
  const load = vi.fn();
  const { result } = renderHook(() => useHoverPrefetch(load));
  for (let i = 0; i < 20; i++) {
    result.current.onMouseEnter();
    vi.advanceTimersByTime(40);
    result.current.onMouseLeave();
  }
  vi.advanceTimersByTime(500);
  expect(load).not.toHaveBeenCalled();
  result.current.onMouseEnter();
  vi.advanceTimersByTime(500);
  expect(load).toHaveBeenCalledTimes(1);
});

it('cancels pending work when the row leaves the virtual list', () => {
  vi.useFakeTimers();
  const load = vi.fn();
  const { result, unmount } = renderHook(() => useHoverPrefetch(load));
  result.current.onMouseEnter();
  unmount();
  vi.advanceTimersByTime(500);
  expect(load).not.toHaveBeenCalled();
});
