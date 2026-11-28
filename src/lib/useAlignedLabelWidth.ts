'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * Measures the widest label inside a hidden mirror stack so stacked link
 * buttons can center the label block while aligning every row's first
 * character along the same vertical axis.
 */
export function useAlignedLabelWidth(measureKey: string) {
  const measurerRef = useRef<HTMLDivElement | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number>(0);

  useIsomorphicLayoutEffect(() => {
    const el = measurerRef.current;
    if (!el) return;

    const measure = () => {
      const width = Math.ceil(el.getBoundingClientRect().width);
      setMeasuredWidth((prev) => (prev !== width ? width : prev));
    };

    measure();

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) measure();
      });
    }

    if (typeof ResizeObserver === 'undefined') {
      return () => {
        cancelled = true;
      };
    }

    const observer = new ResizeObserver(measure);
    observer.observe(el);

    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [measureKey]);

  return {
    measurerRef,
    maxLabelWidth: measureKey ? measuredWidth : 0,
  };
}
