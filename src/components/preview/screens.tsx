'use client';

import { useEffect, useState } from 'react';
import { Card, PageHeading, PillButton, GradeSquare, GradeChip, SeverityChip, SectionLabel, SeverityTiles } from '@/components/app/primitives';
import { GradeRing } from '@/components/app/ui';
import { EmptyState } from '@/components/app/EmptyState';
import { SEV_COLOR, SEV_TINT, type Sev } from '@/components/app/data';
import {
  MY_APPS, REPOS, URL_STEPS, WEBSITE_ISSUES, HOLES, WARNINGS, TO_CHECK, SKIPPED_DB, DID_WELL, FIX_PROMPT,
  stackFor, type AppKind, type ReportItem,
} from './dummy';
import { DashboardSections } from './dashboard';

/**
 * Screens of the /preview flow, built from the same parts and styles as the
 * real app screens (Launch Check home, scan result, Launch Check steps, scanning,
 * purchases). Dummy data only; buttons just move between screens.
 */

export type Screen = 'home' | 'apps' | 'scanning' | 'website' | 'github' | 'pick' | 'checking' | 'ask' | 'report' | 'purchases' | 'settings';

export interface ScreenProps {
  kind: AppKind;
  paid: boolean;
  skipped: boolean;
  go: (screen: Screen, extra?: Record<string, string | null>) => void;
  openApp: (name: string) => void;
  /** Start the Launch Check: back to the Launch Check page, progress shows in a toast. */
  startCheck: () => void;
  /** True while the dummy Launch Check runs (Bookly shows "Checking now"). */
  checking: boolean;
  /** Preview a brand new account with no scans yet. */
  empty: boolean;
  /** A project chosen in the Add app pop-up, preselected on Pick your app. */
  repo: string | null;
  /** Open the New scan pop-up (free website check). */
  newScan: () => void;
}

const GREEN = '#16A34A';

const Chevron = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{ color: '#C7C7C2' }}><path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
);


/* ------------------------------------------------- Home (Launch Check) */
export function HomeScreen({ go, openApp, empty, newScan }: ScreenProps) {
  return (
    <div className="vg-fade">
      <PageHeading
        title="Launch Check"
        subtitle="Before you launch, let us try to break in. We read your code, find what your app is built with, and show you every hole."
      />

      <Card flat className="pb-7 mb-2 border-b border-border">
        <div className="flex items-start justify-between gap-5 flex-wrap">
          <div className="min-w-0 max-w-[62ch]">
            <SectionLabel>Start a Launch Check</SectionLabel>
            <h2 className="font-medium text-[20px] tracking-[-0.02em] mt-[7px]">Check everything before you launch</h2>
            <p className="text-[14px] mt-2 leading-[1.6]" style={{ color: '#737373' }}>
              Connect the GitHub code for your app. We check your code and your live site, then give you a grade, every hole, and one prompt that fixes it all.
            </p>
          </div>
          <PillButton onClick={() => go('github')} icon={<GitHubIcon />}>Start with GitHub</PillButton>
        </div>
      </Card>

      <DashboardSections empty={empty} onStart={() => go('github')} onNewScan={newScan} onOpenApp={openApp} />
    </div>
  );
}


/* ------------------------------------------- My apps (the old table) */
export function AppsScreen({ openApp, newScan, empty }: ScreenProps) {
  const apps = empty ? [] : MY_APPS;
  return (
    <div className="vg-fade">
      <PageHeading
        title="My apps"
        subtitle="Everything you’ve pointed Veilguard at."
        right={<PillButton onClick={newScan}>＋ Add app</PillButton>}
      />
      {apps.length === 0 ? (
        <EmptyState
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M4 8a2 2 0 0 1 2-2h3.2a2 2 0 0 1 1.6.8l.9 1.2H18a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>}
          title="No apps scanned yet"
          subtitle="Paste your website link for a free scan, or pick your GitHub code for a Launch Check."
          action={{ label: 'Scan your first app', onClick: newScan }}
        />
      ) : (
        <div className="border-y border-border overflow-hidden">
          {apps.map((app) => (
            <button
              key={app.name}
              onClick={() => openApp(app.name)}
              className="vg-row w-full flex items-center gap-4 px-5 py-4 text-left cursor-pointer"
              style={{ borderBottom: '1px solid var(--color-hairline)' }}
            >
              <span className="flex-1 min-w-0">
                <span className="block font-medium text-[14.5px] truncate">{app.name}</span>
                <span className="block font-mono text-[12px] truncate mt-[1px]" style={{ color: '#A3A3A3' }}>{app.sub}</span>
              </span>
              <Chevron />
            </button>
          ))}
          <button onClick={newScan} className="vg-row w-full flex items-center justify-center gap-2 py-[15px] text-[14px] font-medium cursor-pointer" style={{ color: '#A3A3A3' }}>
            ＋ Scan another app
          </button>
        </div>
      )}
    </div>
  );
}

/* ----------------------------------------- Scanning (full screen, as today) */
function ScanningView({ title, steps, stack, onDone }: { title: string; steps: string[]; stack?: string[]; onDone: () => void }) {
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (done >= steps.length) {
      const t = setTimeout(onDone, 800);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setDone((d) => d + 1), 1000);
    return () => clearTimeout(t);
  }, [done, steps.length, onDone]);
  const pct = Math.round((done / steps.length) * 100);
  const shown = !stack ? [] : done >= 2 ? stack : done >= 1 ? stack.slice(0, 1) : [];
  return (
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center p-6 vg-fade">
      <div className="relative flex flex-col items-center">
        <GradeRing size={200} pct={pct} color="#0A0A0A" strokeWidth={8}>
          <span className="font-semibold text-[46px] text-ink leading-none">{pct}</span>
          <span className="text-[12px] text-faint font-semibold tracking-[0.05em]">SCANNING</span>
        </GradeRing>
        <div className="w-[300px] mt-7">
          <div className="font-mono text-[15px] text-label text-center truncate">{title}</div>
          <div className="flex flex-col gap-[9px] mt-[22px] text-left">
            {steps.map((s, i) => {
              const state = i < done ? 'done' : i === done ? 'active' : 'pending';
              const color = state === 'done' ? '#1F9D57' : state === 'active' ? '#0A0A0A' : '#B0B0AC';
              return (
                <div key={s} className="flex items-center gap-[10px] text-[14.5px]" style={{ color }}>
                  <span className="w-[16px] h-[16px] flex items-center justify-center shrink-0">
                    {state === 'done' ? (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden><path d="M5 12.5l4 4 10-11" stroke="#1F9D57" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    ) : (
                      <span className="rounded-full" style={{ width: state === 'active' ? 8 : 6, height: state === 'active' ? 8 : 6, background: state === 'active' ? '#0A0A0A' : '#D8D8D4' }} />
                    )}
                  </span>
                  <span>{s}{state === 'done' ? '' : '…'}</span>
                </div>
              );
            })}
          </div>
          {stack && (
            <div className="mt-6 min-h-[64px]">
              {shown.length > 0 && (
                <>
                  <div className="text-center text-faint text-[13px] mb-2">Your app is built with</div>
                  <div className="flex flex-wrap justify-center gap-[6px]">{shown.map((s) => <StackChip key={s} text={s} />)}</div>
                </>
              )}
            </div>
          )}
          {stack && <div className="text-center text-faint text-[13px] mt-4 leading-[1.5]">This takes a few minutes.<br />You can leave, it keeps checking in the background.</div>}
        </div>
      </div>
    </div>
  );
}

export function UrlScanningScreen({ go }: ScreenProps) {
  return <ScanningView title="taskflow.dev" steps={URL_STEPS} onDone={() => go('website')} />;
}


/* ------------------------------------- Free website result (as today) */
export function WebsiteScreen({ go }: ScreenProps) {
  const critical = WEBSITE_ISSUES.filter((i) => i.sev === 'CRITICAL').length;
  return (
    <div className="vg-fade max-w-[860px] mx-auto">
      <Card flat className="py-7">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4 min-w-0">
            <GradeSquare grade="C" size={52} className="shrink-0 vg-pop" />
            <div className="min-w-0">
              <span className="text-[11.5px] font-semibold tracking-[0.06em]" style={{ color: '#9A6412' }}>NEEDS WORK</span>
              <h1 className="font-medium text-[20px] tracking-[-0.02em] mt-[5px]">A few things to fix before you charge money.</h1>
              <div className="text-[13.5px] text-muted mt-[3px]">Just scanned taskflow.dev</div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <PillButton onClick={() => {}}>View all {WEBSITE_ISSUES.length} findings</PillButton>
            <PillButton variant="outline" onClick={() => go('home')}>Home</PillButton>
          </div>
        </div>
        <SeverityTiles critical={critical} warnings={WEBSITE_ISSUES.length - critical} passed={14} className="mt-5" />
      </Card>

      <div className="mt-6 w-full rounded-[16px] border border-border bg-card px-6 py-6 text-left">
        <div className="kicker">Launch Check</div>
        <h2 className="text-[20px] font-semibold tracking-[-0.02em] mt-2">This only checked the outside</h2>
        <p className="text-[14px] text-muted mt-2 leading-[1.6] max-w-[62ch]">
          The free check sees what anyone can see from your website. A Launch Check reads your code too, finds what your app is built with, and shows the holes hidden inside.
        </p>
        <p className="text-[14px] text-muted mt-2 leading-[1.6] max-w-[62ch]">
          You get a grade, every hole, what you did well, and one prompt to paste into your AI tool that fixes it all.
        </p>
        <div className="mt-5 flex items-center gap-4 flex-wrap">
          <button onClick={() => go('github')} className="vg-press cursor-pointer inline-flex items-center justify-center gap-2 bg-ink text-white font-medium text-[15px] rounded-[12px] px-6 h-[48px]">
            <GitHubIcon /> Start my Launch Check
          </button>
          <span className="text-[13px] text-faint">Starts with your GitHub code. $39 one time, only if you want the full list.</span>
        </div>
      </div>

      <div className="mt-8">
        <SectionLabel>Needs your attention</SectionLabel>
        <div className="border-y border-border overflow-hidden mt-2">
          {WEBSITE_ISSUES.map((f, i) => (
            <div key={f.title} className="vg-row flex items-start gap-3 w-full px-[18px] py-4 text-left" style={{ borderTop: i === 0 ? undefined : '1px solid #F4F4F4' }}>
              <span className="pt-[1px]"><SeverityChip sev={f.sev} /></span>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-[14.5px]">{f.title}</div>
                <div className="text-[13px] mt-[4px]" style={{ color: '#737373' }}>{f.why}</div>
              </div>
              <span className="pt-[2px]"><Chevron /></span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------- Launch Check steps (as today) */
function Step({ n, title, done, dim, children }: { n: number; title: string; done: boolean; dim?: boolean; children?: React.ReactNode }) {
  return (
    <Card flat className="py-7">
      <div className="flex gap-4" style={{ opacity: dim ? 0.45 : 1 }}>
        <span
          className="shrink-0 w-[28px] h-[28px] rounded-full grid place-items-center text-[13px] font-medium tnum"
          style={done ? { background: GREEN, color: '#fff' } : { background: '#F5F5F5', color: '#525252' }}
        >
          {done ? <svg width="13" height="13" viewBox="0 0 24 24" fill="none"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg> : n}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[17px] font-medium">{title}</div>
          {children && <div className="text-[14px] mt-[6px] leading-[1.6]" style={{ color: '#525252' }}>{children}</div>}
        </div>
      </div>
    </Card>
  );
}

function LaunchSteps({ at, children }: { at: 1 | 2; children: React.ReactNode }) {
  // Two steps only: after "Start the check" the owner goes back to the Launch
  // Check page and the check runs in a toast, like today's scans.
  return (
    <div className="vg-fade">
      <PageHeading title="Launch Check" subtitle="Before you launch, let us try to break in. We only read, never change your app, and we keep counts, not your records." />
      <div className="flex flex-col divide-y divide-border">
        {children}
        {at === 1 && <Step n={2} title="Pick your app" done={false} dim />}
      </div>
    </div>
  );
}

export function GitHubScreen({ go }: ScreenProps) {
  return (
    <LaunchSteps at={1}>
      <Step n={1} title="Connect your code" done={false}>
        <div className="space-y-4">
          <p>We start with your code on GitHub. It shows us what your app is built with and where the holes are.</p>
          <PillButton onClick={() => go('pick')} icon={<GitHubIcon />}>Connect GitHub</PillButton>
          <p className="text-[12.5px]" style={{ color: '#A3A3A3' }}>We only read. We never change your app, your code or your data. You can disconnect any time.</p>
        </div>
      </Step>
    </LaunchSteps>
  );
}

export function PickScreen({ startCheck, repo }: ScreenProps) {
  const [picked, setPicked] = useState(repo ?? REPOS[0]!.name);
  const [agree, setAgree] = useState(true);
  const [site, setSite] = useState('');
  return (
    <LaunchSteps at={2}>
      <Step n={1} title="Connect your code" done><p>GitHub is connected.</p></Step>
      <Step n={2} title="Pick your app" done={false}>
        <div className="space-y-4">
          <p>Which project are you about to launch?</p>
          <div className="flex flex-col gap-[8px] max-w-[520px]">
            {REPOS.map((r) => (
              <button
                key={r.name}
                onClick={() => setPicked(r.name)}
                className="cursor-pointer rounded-[10px] border px-4 py-3 text-left flex items-center gap-3"
                style={{ borderColor: picked === r.name ? '#0A0A0A' : 'var(--color-border)' }}
              >
                <span className="w-[16px] h-[16px] rounded-full border-2 grid place-items-center shrink-0" style={{ borderColor: picked === r.name ? '#0A0A0A' : '#D4D4D4' }}>
                  {picked === r.name && <span className="w-[7px] h-[7px] rounded-full bg-ink" />}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[14px] font-medium text-ink">{r.name}</span>
                  <span className="block text-[12.5px]" style={{ color: '#A3A3A3' }}>{r.note}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="max-w-[520px]">
            <div className="text-[13px] font-medium text-ink mb-2">Link to your live app</div>
            <div className="flex items-center gap-[9px] rounded-[10px] px-[14px] min-h-[46px]" style={{ background: '#F7F7F7' }}>
              <span className="font-mono text-[14px]" style={{ color: '#A3A3A3' }}>https://</span>
              <input value={site} onChange={(e) => setSite(e.target.value)} placeholder="your-app.com" aria-label="Live link" style={{ outline: 'none', background: 'transparent' }} className="flex-1 border-0 text-[15px] min-w-0 text-ink" />
            </div>
            <div className="text-[12.5px] mt-3 mb-2" style={{ color: '#737373' }}>Or pick a site you already checked</div>
            <div className="flex gap-[8px] flex-wrap">
              {MY_APPS.filter((a) => a.url).map((a) => (
                <button
                  key={a.url}
                  onClick={() => setSite(a.url)}
                  className="cursor-pointer inline-flex items-center gap-[7px] rounded-full border px-[12px] py-[6px] text-[13px] font-medium"
                  style={{ borderColor: site === a.url ? '#0A0A0A' : 'var(--color-border)', background: site === a.url ? '#F5F5F4' : undefined }}
                >
                  <GradeChip grade={a.grade} />
                  <span className="font-mono text-[12.5px]">{a.url}</span>
                </button>
              ))}
            </div>
          </div>
          <label className="flex gap-3 items-start text-[13.5px] max-w-[70ch] cursor-pointer" style={{ color: '#404040' }}>
            <input type="checkbox" className="mt-[3px]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>I own this app and I allow Veilguard to test it.</span>
          </label>
          <PillButton onClick={startCheck} disabled={!agree || !site.trim()}>Start the check</PillButton>
          <p className="text-[12.5px]" style={{ color: '#A3A3A3' }}>It takes a few minutes. You can keep using Veilguard, we show the progress in the corner.</p>
        </div>
      </Step>
    </LaunchSteps>
  );
}

/* ------------------------------------- Ask to connect (only if needed) */
export function AskScreen({ go }: ScreenProps) {
  return (
    <div className="vg-fade">
      <PageHeading title="One more thing" subtitle="Your code is checked. There is one part we cannot see from the code alone." />
      <div className="flex flex-col divide-y divide-border">
        <Card flat className="py-7">
          <div className="flex gap-4">
            <span className="shrink-0 w-[28px] h-[28px] rounded-[8px] grid place-items-center text-[13px] font-semibold text-white" style={{ background: '#3ECF8E' }}>S</span>
            <div className="min-w-0 flex-1">
              <div className="text-[17px] font-medium">Your app keeps its data in Supabase</div>
              <div className="text-[14px] mt-[6px] leading-[1.6] space-y-4" style={{ color: '#525252' }}>
                <p>From your code we cannot tell if a stranger can read your customers’ data, like your bookings and profiles. If you connect Supabase, we try to read it the way a stranger would and show you exactly what is open.</p>
                <div className="flex gap-[10px] flex-wrap">
                  <PillButton onClick={() => go('report', { skip: null })}>Connect Supabase</PillButton>
                  <PillButton variant="outline" onClick={() => go('report', { skip: '1' })}>Skip, finish without it</PillButton>
                </div>
                <p className="text-[12.5px]" style={{ color: '#A3A3A3' }}>Read only. We only count rows, we never copy, change or delete your data.</p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- Report */
export function ReportScreen({ go, paid, skipped, kind, startCheck }: ScreenProps) {
  const [copied, setCopied] = useState(false);
  const noDb = skipped && kind === 'supabase';
  const holes = noDb ? HOLES.slice(1) : HOLES;
  const toCheck = noDb ? [SKIPPED_DB, ...TO_CHECK] : TO_CHECK;
  const copy = () => { void navigator.clipboard?.writeText(FIX_PROMPT).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1800); };
  return (
    <div className="vg-fade max-w-[860px] mx-auto">
      <Card flat className="py-7">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4 min-w-0">
            <GradeSquare grade="D" size={52} className="shrink-0 vg-pop" />
            <div className="min-w-0">
              <span className="text-[11.5px] font-semibold tracking-[0.06em]" style={{ color: '#C23B3F' }}>LAUNCH CHECK</span>
              <h1 className="font-medium text-[20px] tracking-[-0.02em] mt-[5px]">{holes.length} holes to fix before you launch.</h1>
              <div className="text-[13.5px] text-muted mt-[3px]">Checked bookly and bookly.app</div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {paid && <PillButton onClick={copy}>{copied ? 'Copied' : 'Copy the fix prompt'}</PillButton>}
            <PillButton variant="outline" onClick={() => go('home')}>Home</PillButton>
          </div>
        </div>
        <div className="flex flex-wrap gap-[6px] mt-4">{stackFor(kind).map((s) => <StackChip key={s} text={s} />)}</div>
        <ReportTiles holes={holes.length} warnings={WARNINGS.length} check={toCheck.length} good={DID_WELL.length} />
      </Card>

      {paid ? (
        <div className="mt-6 w-full rounded-[16px] border border-border bg-card px-6 py-6">
          <div className="kicker">Your fix prompt</div>
          <p className="text-[14px] text-muted mt-2">Paste it into Lovable, Cursor or your AI tool. Publish your app, then press Check my fix.</p>
          <pre className="mt-4 rounded-[10px] px-4 py-3 text-[13px] whitespace-pre-wrap leading-[1.6] font-mono" style={{ background: '#F7F7F7', color: '#262626' }}>{FIX_PROMPT}</pre>
          <div className="mt-4 flex gap-[10px] flex-wrap">
            <PillButton onClick={copy}>{copied ? 'Copied' : 'Copy the fix prompt'}</PillButton>
            <PillButton variant="outline" onClick={startCheck}>Check my fix</PillButton>
          </div>
          <p className="text-[12.5px] mt-3" style={{ color: '#A3A3A3' }}>Check my fix is included until December 24, 2026.</p>
        </div>
      ) : (
        <div className="mt-6 w-full rounded-[16px] border border-border bg-card px-6 py-6 text-left">
          <div className="kicker">Launch Check</div>
          <h2 className="text-[20px] font-semibold tracking-[-0.02em] mt-2">See every hole and get the fix</h2>
          <p className="text-[14px] text-muted mt-2 leading-[1.6] max-w-[62ch]">
            Unlock the full list and one prompt for your AI tool that fixes everything below. Then check your fix as often as you need for 30 days.
          </p>
          <div className="mt-5 flex items-center gap-4 flex-wrap">
            <button onClick={() => go('report', { paid: '1' })} className="vg-press cursor-pointer inline-flex items-center justify-center bg-ink text-white font-medium text-[15px] rounded-[12px] px-6 h-[48px]">
              Unlock for $39
            </button>
            <span className="text-[13px] text-faint">One time for this app. No subscription.</span>
          </div>
        </div>
      )}

      <ReportSection title="Fix before launch" sev="CRITICAL" items={holes} locked={!paid} showFirst />
      <ReportSection title="Worth fixing" sev="WARNING" items={WARNINGS} locked={!paid} />
      <ReportSection title="Check yourself" items={toCheck} locked={!paid} />

      <div className="mt-8">
        <SectionLabel>What you did well</SectionLabel>
        <div className="border-y border-border overflow-hidden mt-2">
          {DID_WELL.map((d, i) => (
            <div key={d} className="flex items-center gap-3 px-[18px] py-[14px]" style={{ borderTop: i === 0 ? undefined : '1px solid #F4F4F4' }}>
              <SeverityChip sev="PASSED" />
              <span className="text-[14.5px] font-medium">{d}</span>
            </div>
          ))}
        </div>
      </div>

      {paid && (
        <div className="mt-8 flex gap-[10px] flex-wrap">
          <PillButton variant="outline" onClick={() => {}}>Download launch report</PillButton>
        </div>
      )}
    </div>
  );
}

function ReportTiles({ holes, warnings, check, good }: { holes: number; warnings: number; check: number; good: number }) {
  const tiles: { n: number; label: string; sev: Sev | null }[] = [
    { n: holes, label: 'Fix before launch', sev: 'CRITICAL' },
    { n: warnings, label: 'Worth fixing', sev: 'WARNING' },
    { n: check, label: 'Check yourself', sev: null },
    { n: good, label: 'Done well', sev: 'PASSED' },
  ];
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-4 sm:divide-x divide-border mt-5">
      {tiles.map((t, i) => (
        <div key={t.label} className={i === 0 ? 'pr-4' : 'px-4 sm:pl-5'}>
          <div className="flex items-center gap-2">
            <span className="w-[8px] h-[8px] rounded-full shrink-0" style={{ background: t.sev ? SEV_COLOR[t.sev] : '#A3A3A3' }} />
            <span className="text-[12.5px] font-medium" style={{ color: '#737373' }}>{t.label}</span>
          </div>
          <div className="tnum text-[26px] font-semibold leading-none mt-[10px]" style={{ color: t.sev ? SEV_TINT[t.sev].fg : '#525252' }}>{t.n}</div>
        </div>
      ))}
    </div>
  );
}

function ReportSection({ title, sev, items, locked, showFirst }: { title: string; sev?: Sev; items: ReportItem[]; locked: boolean; showFirst?: boolean }) {
  if (items.length === 0) return null;
  return (
    <div className="mt-8">
      <SectionLabel>{title} · {items.length}</SectionLabel>
      <div className="border-y border-border overflow-hidden mt-2">
        {items.map((f, i) => {
          const hidden = locked && !(showFirst && i === 0);
          return (
            <div key={f.title} className="vg-row flex items-start gap-3 w-full px-[18px] py-4 text-left" style={{ borderTop: i === 0 ? undefined : '1px solid #F4F4F4' }}>
              <span className="pt-[1px]">
                {sev ? <SeverityChip sev={sev} /> : <span className="inline-flex items-center rounded-[6px] px-[8px] py-[3px] text-[11px] font-medium tracking-[0.02em]" style={{ background: '#F5F5F4', color: '#525252' }}>CHECK</span>}
              </span>
              {hidden ? (
                <div className="flex-1 min-w-0 flex items-center gap-3 pt-[3px]">
                  <span className="h-[12px] rounded-full flex-1 max-w-[320px]" style={{ background: '#EDEDED' }} />
                  <span className="text-[12.5px] shrink-0" style={{ color: '#A3A3A3' }}>Unlock to see</span>
                </div>
              ) : (
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-[14.5px]">{f.title}</div>
                  <div className="text-[13px] mt-[4px]" style={{ color: '#737373' }}>{f.why}</div>
                  <div className="font-mono text-[11.5px] mt-[4px] truncate" style={{ color: '#A3A3A3' }}>{f.where}</div>
                </div>
              )}
              {!hidden && <span className="pt-[2px]"><Chevron /></span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ Purchases */
export function PurchasesScreen({ openApp }: ScreenProps) {
  return (
    <div className="vg-fade">
      <PageHeading title="Purchases" subtitle="Each Launch Check is paid once per app. No subscription." />
      <div className="flex flex-col border-t border-border">
        {[
          { app: 'Bookly', date: 'November 24, 2026', until: 'December 24, 2026' },
          { app: 'Petshop', date: 'October 2, 2026', until: 'November 1, 2026' },
        ].map((p) => (
          <div key={p.app} className="flex items-center gap-4 py-[18px] border-b border-border flex-wrap">
            <div className="min-w-0 flex-1">
              <div className="text-[16px] font-medium">{p.app}</div>
              <div className="font-mono text-[12px] mt-[2px]" style={{ color: '#A3A3A3' }}>Bought {p.date} · Check my fix until {p.until}</div>
            </div>
            <span className="rounded-full px-[10px] py-[3px] text-[12.5px] font-medium tnum" style={{ background: '#F5F5F5', color: '#0A0A0A' }}>$39 one time</span>
            <PillButton variant="outline" onClick={() => openApp(p.app)}>View report</PillButton>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- Settings */
export function SettingsScreen({ kind }: ScreenProps) {
  const rows = [
    { name: 'GitHub', note: 'Connected · bookly', on: true },
    { name: 'Supabase', note: kind === 'supabase' ? 'Connected · read only' : 'Not connected', on: kind === 'supabase' },
  ];
  return (
    <div className="vg-fade">
      <PageHeading title="Settings" subtitle="What Veilguard can read. We only ask for a connection when your app needs it." />
      <SectionLabel>Connections</SectionLabel>
      <div className="flex flex-col border-t border-border mt-2">
        {rows.map((r) => (
          <div key={r.name} className="flex items-center gap-4 py-[18px] border-b border-border flex-wrap">
            <div className="min-w-0 flex-1">
              <div className="text-[16px] font-medium">{r.name}</div>
              <div className="font-mono text-[12px] mt-[2px]" style={{ color: '#A3A3A3' }}>{r.note}</div>
            </div>
            <PillButton variant="outline" onClick={() => {}}>{r.on ? 'Disconnect' : 'Connect'}</PillButton>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- bits */
function StackChip({ text }: { text: string }) {
  return <span className="inline-flex items-center rounded-full px-[10px] py-[3px] text-[12.5px] font-medium vg-fade" style={{ background: '#F5F5F4', color: '#262626' }}>{text}</span>;
}

function GitHubIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}
