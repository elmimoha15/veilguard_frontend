'use client';

import { GOOD_TO_HAVE_INTRO, type UiFinding } from '@/lib/adapters';

/**
 * "Good to have": extra hardening (e.g. missing security headers), collapsed
 * below the real issues so it never competes with them. Each finding lists what
 * it covers (for headers: each missing one and what it stops); the row opens the
 * finding for the exact fix.
 */
export default function GoodToHave({ items, onOpen }: { items: UiFinding[]; onOpen: (f: UiFinding) => void }) {
  if (items.length === 0) return null;
  return (
    <details className="mt-2 border-t border-border py-5 group">
      <summary className="cursor-pointer list-none flex items-center gap-2 text-[14.5px] font-medium text-ink flex-wrap">
        <span className="transition-transform group-open:rotate-90" aria-hidden>›</span>
        Good to have ({items.length})
        <span className="text-[13px] font-normal text-faint">{GOOD_TO_HAVE_INTRO}</span>
      </summary>
      <div className="mt-3">
        {items.map((f, i) => (
          <button
            key={f.id}
            onClick={() => onOpen(f)}
            className="vg-row flex items-start gap-3 w-full py-[12px] text-left cursor-pointer"
            style={{ borderTop: i === 0 ? undefined : '1px solid #F4F4F4' }}
          >
            <div className="flex-1 min-w-0">
              <div className="text-[14px] font-medium text-ink">{f.title}</div>
              {f.headers && f.headers.length > 0 ? (
                <ul className="mt-[6px] flex flex-col gap-[4px]">
                  {f.headers.map((h) => (
                    <li key={h.name} className="text-[13px] leading-[1.45]" style={{ color: '#737373' }}>
                      <span className="font-mono text-[12px] text-ink">{h.name}</span> {h.stops}
                    </li>
                  ))}
                </ul>
              ) : (
                f.what && <div className="text-[13px] mt-[2px] leading-[1.5]" style={{ color: '#737373' }}>{f.what}</div>
              )}
            </div>
            <span className="shrink-0 self-center text-[12.5px] font-medium text-muted">View fix ›</span>
          </button>
        ))}
      </div>
    </details>
  );
}
