'use client';

import { useState } from 'react';
import { Card, GradeSquare, PillButton, Segmented, AreaTrend } from '@/components/app/primitives';
import { HEAT_RAMP } from '@/components/app/data';
import { useReducedMotion } from '@/lib/useReducedMotion';
import { PROGRESS, ACTIVITY, RECENT_SCANS } from './dummy';

/**
 * The Launch Check page sections, built from the old Overview's own parts: the
 * progress chart (AreaTrend), scan activity in the old heatmap
 * colors laid out like GitHub, and the three most recent scans. Same empty states.
 */

type Range = '12' | '90d' | 'all';

export function DashboardSections({ empty, onStart, onNewScan, onOpenApp }: { empty: boolean; onStart: () => void; onNewScan: () => void; onOpenApp: (name: string) => void }) {
  return (
    <div className="grid gap-0 items-start min-[1080px]:grid-cols-[minmax(0,1fr)_316px]">
      <div className="flex flex-col divide-y divide-border min-[1080px]:pr-8">
        <ProgressCard empty={empty} onStart={onStart} />
      </div>
      <div className="flex flex-col divide-y divide-border border-t border-border pt-7 min-[1080px]:border-t-0 min-[1080px]:pt-0 min-[1080px]:border-l min-[1080px]:pl-8">
        <ActivityCard empty={empty} onNewScan={onNewScan} />
        <RecentScans empty={empty} onNewScan={onNewScan} onOpenApp={onOpenApp} />
      </div>
    </div>
  );
}

/* -------------------------------------------- progress chart (old AreaTrend) */
function ProgressCard({ empty, onStart }: { empty: boolean; onStart: () => void }) {
  const reduce = useReducedMotion();
  const apps = Object.keys(PROGRESS);
  const [app, setApp] = useState(apps[0]!);
  const [range, setRange] = useState<Range>('12');
  const pts = PROGRESS[app]!;
  const baseline = pts[0]!.holes;
  const chartVals = pts.map((p) => baseline - p.holes);
  const hasTrend = !empty && chartVals.length >= 2 && chartVals[chartVals.length - 1]! > 0;

  return (
    <Card flat className="py-6 min-[1080px]:pt-0">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[15px] font-medium">Holes fixed over time</div>
          <div className="text-[12.5px] mt-[1px]" style={{ color: '#A3A3A3' }}>Total fixes, up and to the right is good.</div>
        </div>
        {hasTrend && (
          <div className="flex items-center gap-2 flex-wrap">
            <Segmented options={apps.map((a) => ({ id: a, label: a }))} value={app} onChange={setApp} />
            <Segmented options={[{ id: '12', label: '12 checks' }, { id: '90d', label: '90d' }, { id: 'all', label: 'All' }] as const} value={range} onChange={setRange} />
          </div>
        )}
      </div>
      <div className="mt-4">
        {hasTrend ? (
          <>
            <AreaTrend key={app} points={chartVals} color="#16A34A" reduce={reduce} />
            <div className="flex justify-between mt-2 font-mono text-[10.5px]" style={{ color: '#A3A3A3' }}>
              <span>{pts[0]!.date}</span>
              <span>{pts[pts.length - 1]!.date}</span>
            </div>
          </>
        ) : (
          <div className="h-[200px] flex flex-col items-center justify-center text-center px-6 gap-1">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden><path d="M4 15l5-5 4 4 7-7" stroke="#16A34A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><path d="M14 7h6v6" stroke="#16A34A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <div className="text-[13.5px] font-medium mt-1">Your progress will chart here</div>
            <div className="text-[12.5px] max-w-[42ch]" style={{ color: '#A3A3A3' }}>Run a Launch Check, fix what it finds, then press Check my fix. This line climbs, a running total of everything you’ve fixed.</div>
            {empty && <PillButton onClick={onStart} className="mt-3">Start a Launch Check</PillButton>}
          </div>
        )}
      </div>
    </Card>
  );
}

/* ------------------------- scan activity: old heatmap colors, GitHub layout */
function ActivityCard({ empty, onNewScan }: { empty: boolean; onNewScan: () => void }) {
  // 16 weeks, oldest first, each week Monday to Sunday (like GitHub).
  const weeks = 16;
  const data = empty ? new Array(weeks * 7).fill(0) : ACTIVITY;
  const max = Math.max(1, ...data);
  const step = (v: number) => (v <= 0 ? 0 : Math.min(4, 1 + Math.floor((v / max) * 3.999)));
  const total = data.reduce((a, b) => a + b, 0);
  const months = ['Aug', 'Sep', 'Oct', 'Nov'];
  return (
    <Card flat className="pb-7 min-[1080px]:pt-0">
      <h3 className="text-[15px] font-medium">Scan activity</h3>
      <p className="text-[13px] mt-[1px]" style={{ color: '#A3A3A3' }}>{total > 0 ? `${total} scans in the last 4 months` : 'No scans yet'}</p>
      <div className="mt-4 flex gap-[6px]">
        <div className="flex flex-col gap-[3px] pt-[16px] font-mono text-[9.5px]" style={{ color: '#A3A3A3' }}>
          {['', 'Mon', '', 'Wed', '', 'Fri', ''].map((d, i) => <span key={i} className="h-[13px] leading-[13px]">{d}</span>)}
        </div>
        <div className="min-w-0">
          <div className="flex justify-between font-mono text-[9.5px] h-[13px] mb-[3px]" style={{ color: '#A3A3A3' }}>
            {months.map((m) => <span key={m}>{m}</span>)}
          </div>
          <div className="grid grid-flow-col grid-rows-7 gap-[3px]">
            {data.map((v, i) => (
              <span key={i} title={v ? `${v} scan${v === 1 ? '' : 's'}` : 'No scans'} style={{ width: 13, height: 13, borderRadius: 3, background: HEAT_RAMP[step(v)] }} />
            ))}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between mt-4 font-mono text-[10.5px]" style={{ color: '#A3A3A3' }}>
        <span>16 weeks ago</span>
        <span className="flex items-center gap-[3px]">Less {HEAT_RAMP.map((c) => <span key={c} style={{ width: 9, height: 9, borderRadius: 2, background: c }} />)} More</span>
      </div>
      {empty && (
        <p className="text-[13px] mt-4 leading-[1.5]" style={{ color: '#737373' }}>
          Every scan fills in a square. <button onClick={onNewScan} className="underline cursor-pointer text-ink">Run a free scan</button> to start.
        </p>
      )}
    </Card>
  );
}

/* ----------------------------------------------------- recent scans (old) */
function RecentScans({ empty, onNewScan, onOpenApp }: { empty: boolean; onNewScan: () => void; onOpenApp: (name: string) => void }) {
  return (
    <Card flat className="py-7">
      <h3 className="text-[15px] font-medium">Recent scans</h3>
      {empty ? (
        <div className="py-4">
          <p className="text-[13px]" style={{ color: '#A3A3A3' }}>No scans yet. Paste your app’s link and get a grade in about a minute.</p>
          <PillButton variant="outline" onClick={onNewScan} className="mt-3">New scan</PillButton>
        </div>
      ) : (
        <div className="flex flex-col mt-1">
          {RECENT_SCANS.slice(0, 3).map((s, i) => (
            <button key={i} onClick={() => onOpenApp(s.app)} className="vg-row flex items-center gap-3 py-[12px] text-left cursor-pointer" style={{ borderTop: i === 0 ? undefined : '1px solid #F4F4F4' }}>
              <GradeSquare grade={s.grade} size={26} />
              <span className="flex-1 min-w-0">
                <span className="block text-[13px] font-medium truncate">{s.app}</span>
                <span className="block text-[11.5px] mt-[1px]" style={{ color: '#A3A3A3' }}>{s.kind} · {s.when}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </Card>
  );
}
