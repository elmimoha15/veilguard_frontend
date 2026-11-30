'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import PreviewShell, { type Nav } from './PreviewShell';
import {
  HomeScreen, AppsScreen, UrlScanningScreen, WebsiteScreen, GitHubScreen, PickScreen, AskScreen,
  ReportScreen, PurchasesScreen, SettingsScreen, type Screen, type ScreenProps,
} from './screens';
import { CHECK_STEPS, stackFor, type AppKind } from './dummy';

/**
 * Clickable preview of the new flow with dummy data (localhost only), inside a
 * copy of the real app layout. The screen, app type and paid state live in the
 * URL so any screen opens directly and Back works.
 */

const SCREENS: { key: Screen; label: string; crumb: string; nav: Nav | null; full?: boolean; el: (p: ScreenProps) => React.ReactNode }[] = [
  { key: 'home', label: 'Home', crumb: 'Launch Check', nav: 'home', el: (p) => <HomeScreen {...p} /> },
  { key: 'apps', label: 'My apps', crumb: 'My apps', nav: 'apps', el: (p) => <AppsScreen {...p} /> },
  { key: 'scanning', label: 'Free scan running', crumb: '', nav: null, full: true, el: (p) => <UrlScanningScreen {...p} /> },
  { key: 'website', label: 'Free website result', crumb: 'Scan result', nav: null, el: (p) => <WebsiteScreen {...p} /> },
  { key: 'github', label: 'Connect GitHub', crumb: 'Launch Check', nav: 'home', el: (p) => <GitHubScreen {...p} /> },
  { key: 'pick', label: 'Pick your app', crumb: 'Launch Check', nav: 'home', el: (p) => <PickScreen {...p} /> },
  { key: 'ask', label: 'Ask to connect', crumb: 'Launch Check', nav: 'home', el: (p) => <AskScreen {...p} /> },
  { key: 'report', label: 'Report', crumb: 'Bookly', nav: null, el: (p) => <ReportScreen {...p} /> },
  { key: 'purchases', label: 'Purchases', crumb: 'Purchases', nav: 'purchases', el: (p) => <PurchasesScreen {...p} /> },
  { key: 'settings', label: 'Settings', crumb: 'Settings', nav: 'settings', el: (p) => <SettingsScreen {...p} /> },
];

export default function FlowPreview() {
  const router = useRouter();
  const params = useSearchParams();
  const current = SCREENS.find((s) => s.key === params.get('screen')) ?? SCREENS[0]!;
  const kind: AppKind = params.get('app') === 'none' ? 'none' : 'supabase';
  const paid = params.get('paid') === '1';
  const skipped = params.get('skip') === '1';
  const empty = params.get('empty') === '1';
  // ?add=url or ?add=github opens the Add app pop-up on that tab (for screenshots).
  const [addOpen, setAddOpen] = useState(() => !!params.get('add'));

  const go = (next: Screen, extra: Record<string, string | null> = {}) => {
    const q = new URLSearchParams(params.toString());
    q.set('screen', next);
    for (const [k, v] of Object.entries(extra)) {
      if (v === null) q.delete(k); else q.set(k, v);
    }
    router.push(`/preview?${q.toString()}`);
    window.scrollTo(0, 0);
  };

  const openApp = (name: string) => {
    if (name === 'Taskflow') go('website');
    else go('report', { paid: name === 'Petshop' || name === 'Bookly' && paid ? '1' : null });
  };

  // The dummy Launch Check: runs in a corner toast, like today's scans.
  // ?run=40 opens the preview with the toast already at 40% (for screenshots).
  const [run, setRun] = useState<{ pct: number } | null>(() => (params.get('run') ? { pct: Number(params.get('run')) || 0 } : null));
  useEffect(() => {
    if (!run) return;
    // Finished: open the result right away, no extra click.
    if (run.pct >= 100) {
      const t = setTimeout(() => { setRun(null); go(kind === 'supabase' ? 'ask' : 'report'); }, 400);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setRun({ pct: Math.min(100, run.pct + 4) }), 280);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);
  const startCheck = () => { setRun({ pct: 0 }); go('home', { skip: null }); };
  const viewResult = () => { setRun(null); go(kind === 'supabase' ? 'ask' : 'report'); };

  const props: ScreenProps = { kind, paid, skipped, go, openApp, startCheck, checking: !!run && run.pct < 100, empty, newScan: () => setAddOpen(true), repo: params.get('repo') };
  const body = current.el(props);

  return (
    <>
      {current.full ? body : (
        <PreviewShell
          crumb={current.crumb}
          active={current.nav}
          onNav={(n) => go(n === 'home' ? 'home' : n)}
          onOpenApp={openApp}
          onRunFreeScan={() => go('scanning')}
          onPickRepo={(repo) => go('pick', { repo })}
          initialMethod={params.get('add') === 'github' ? 'github' : 'url'}
          addOpen={addOpen}
          setAddOpen={setAddOpen}
          empty={empty}
        >
          {body}
        </PreviewShell>
      )}
      {run && <CheckToast pct={run.pct} kind={kind} onView={viewResult} onDismiss={() => setRun(null)} />}
      <Controls screen={current.key} kind={kind} paid={paid} empty={empty} go={go} />
    </>
  );
}

/** Same look as the real scan toast (ScanWatcher): running with a bar, then done with View results. */
function CheckToast({ pct, kind, onView, onDismiss }: { pct: number; kind: AppKind; onView: () => void; onDismiss: () => void }) {
  const phase = CHECK_STEPS[Math.min(CHECK_STEPS.length - 1, Math.floor((pct / 100) * CHECK_STEPS.length))]!;
  const stack = stackFor(kind);
  const found = pct >= 30 ? stack : pct >= 15 ? stack.slice(0, 1) : [];
  const DismissX = (
    <button onClick={onDismiss} aria-label="Dismiss" className="shrink-0 -mr-1 -mt-1 w-6 h-6 rounded-md flex items-center justify-center text-tertiary hover:bg-[#F2F2EF] transition-colors cursor-pointer">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
    </button>
  );
  return (
    <div className="fixed z-[9997] bottom-[80px] right-5 w-[320px] max-w-[calc(100vw-2rem)] bg-card border border-border rounded-[12px] p-4 shadow-[0_16px_40px_-14px_rgba(0,0,0,.3)] vg-pop">
      {pct >= 100 ? (
        <>
          <div className="flex items-start gap-[10px]">
            <span className="shrink-0 mt-[1px] w-[18px] h-[18px] rounded-full flex items-center justify-center" style={{ background: '#EAF6EF' }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M5 12.5l4 4 10-10" stroke="#1F9D57" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </span>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-[14px]">Launch Check complete · D</div>
              <div className="font-mono text-[11.5px] text-faint truncate mt-[2px]">bookly</div>
            </div>
            {DismissX}
          </div>
          <button onClick={onView} className="vg-press mt-3 w-full rounded-[10px] py-[9px] font-semibold text-[13.5px] bg-ink text-white cursor-pointer">View results</button>
        </>
      ) : (
        <>
          <div className="flex items-start gap-[10px]">
            <span className="shrink-0 mt-[4px] w-[9px] h-[9px] rounded-full" style={{ background: '#0A0A0A', animation: 'vgPulse 1.4s ease-in-out infinite' }} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-[14px] truncate">Checking bookly</div>
                <span className="shrink-0 font-semibold text-[13px] text-ink">{pct > 0 ? `${pct}%` : ''}</span>
              </div>
              <div className="font-mono text-[11.5px] text-faint truncate mt-[2px]">{phase.toLowerCase()}…</div>
            </div>
            {DismissX}
          </div>
          <div className="mt-3">
            <div className="h-[6px] bg-border-2 rounded-full overflow-hidden">
              <div className="h-full bg-ink rounded-full transition-[width] duration-300" style={{ width: `${pct}%` }} />
            </div>
          </div>
          {found.length > 0 && (
            <div className="mt-3 text-[12px]" style={{ color: '#737373' }}>
              Built with <span className="text-ink font-medium">{found.join(', ')}</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Small floating box to jump around the preview. Not part of the design. */
function Controls({ screen, kind, paid, empty, go }: { screen: Screen; kind: AppKind; paid: boolean; empty: boolean; go: ScreenProps['go'] }) {
  const [open, setOpen] = useState(true);
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="fixed bottom-4 left-[76px] z-[400] cursor-pointer rounded-full px-3 py-2 text-[12px] font-medium shadow-lg" style={{ background: '#FEF9C3', border: '1px solid #FDE68A' }}>
        Preview controls
      </button>
    );
  }
  return (
    <div className="fixed bottom-4 left-[76px] z-[400] w-[230px] rounded-[12px] p-3 text-[12.5px] shadow-lg" style={{ background: '#FEF9C3', border: '1px solid #FDE68A' }}>
      <div className="flex items-center justify-between mb-2">
        <span className="font-semibold">Preview, dummy data</span>
        <button onClick={() => setOpen(false)} className="cursor-pointer text-[#8A6100]">Hide</button>
      </div>
      <select value={screen} onChange={(e) => go(e.target.value as Screen)} className="w-full rounded-[6px] border border-[#FDE68A] bg-white px-2 py-1 mb-2">
        {SCREENS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
      </select>
      <div className="flex gap-2">
        <button onClick={() => go(screen, { app: kind === 'supabase' ? 'none' : null })} className="flex-1 cursor-pointer rounded-[6px] border border-[#FDE68A] bg-white px-2 py-1">
          {kind === 'supabase' ? 'Uses Supabase' : 'No database'}
        </button>
        <button onClick={() => go(screen, { paid: paid ? null : '1' })} className="flex-1 cursor-pointer rounded-[6px] border border-[#FDE68A] bg-white px-2 py-1">
          {paid ? 'Paid' : 'Not paid'}
        </button>
      </div>
      <button onClick={() => go(screen, { empty: empty ? null : '1' })} className="w-full mt-2 cursor-pointer rounded-[6px] border border-[#FDE68A] bg-white px-2 py-1">
        {empty ? 'New account, no scans' : 'Account with history'}
      </button>
    </div>
  );
}
