'use client';

import { useEffect, useRef } from 'react';

/**
 * Counts a stat like "45%", "170+" or "60s" up from 0 the first time it scrolls
 * into view. SSR renders the final value (SEO, no-JS), and anything that isn't a
 * plain number plus suffix (e.g. "3-5 min") is left as-is. Writes textContent
 * directly so the count doesn't re-render React every frame.
 */
export default function CountUp({ value, duration = 1400 }: { value: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const m = /^(\d+)(\D*)$/.exec(value);
    if (!el || !m || typeof IntersectionObserver === 'undefined') return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const target = Number(m[1]);
    const suffix = m[2];
    let raf = 0;
    el.textContent = `0${suffix}`;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        const start = performance.now();
        const step = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 4);
          el.textContent = `${Math.round(target * eased)}${suffix}`;
          if (t < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); el.textContent = value; };
  }, [value, duration]);

  return <span ref={ref} className="tabular-nums">{value}</span>;
}
