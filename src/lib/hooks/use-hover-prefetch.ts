import { useEffect, useRef } from 'react';

// Skip items the pointer only passes over while scrolling.
export function useHoverPrefetch(prefetch: () => void) {
  const timer = useRef<number>();

  function cancel() {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  }

  useEffect(() => cancel, []);

  return {
    onMouseEnter() {
      cancel();
      timer.current = window.setTimeout(prefetch, 180);
    },
    onMouseLeave: cancel,
  };
}
