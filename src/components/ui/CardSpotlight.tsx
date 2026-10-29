'use client';

import { useEffect } from 'react';

/**
 * One delegated pointer listener that feeds the cursor position to whichever
 * `.spot` card is under the mouse (as --mx / --my), so the CSS can paint a soft
 * yellow spotlight that follows the cursor. Renders nothing.
 */
export default function CardSpotlight() {
  useEffect(() => {
    if (!matchMedia('(hover: hover)').matches) return;
    const onMove = (e: PointerEvent) => {
      const card = (e.target as Element | null)?.closest?.('.spot') as HTMLElement | null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => document.removeEventListener('pointermove', onMove);
  }, []);
  return null;
}
