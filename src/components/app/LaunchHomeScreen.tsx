'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from './state';
import { useAuth } from '@/lib/auth';
import { useApps, repoDisplay, type App } from '@/lib/hooks';
import { ensureAppId } from '@/lib/scans';
import { hostOf } from '@/lib/url';
import { subscribeMyLaunches, subscribeRun, launchStep, type LaunchCheck, type LaunchRun, type StepTone } from '@/lib/launch';
import type { Grade } from './data';
import { PageHeading, PillButton, GradeChip } from './primitives';
import { api } from '@/lib/api';
import { checkUrl } from '@/lib/url';
import { startFailure } from '@/lib/scanError';
import OverviewScanCard from './OverviewScanCard';

const TONE: Record<StepTone, { bg: string; fg: string }> = {
  todo: { bg: '#F5F5F4', fg: '#525252' },
  attention: { bg: '#FEF2F2', fg: '#B91C1C' },
  busy: { bg: '#FFF7E0', fg: '#8A6100' },
  done: { bg: '#ECFDF3', fg: '#15803D' },
};

/** Live Launch Checks for the signed-in user, keyed by app id. */
export function useMyLaunches(): Map<string, LaunchCheck> {
  const { user } = useAuth();
  const [launches, setLaunches] = useState<Map<string, LaunchCheck>>(new Map());
  useEffect(() => {
    if (!user) return;
    return subscribeMyLaunches(user.uid, (ls) => setLaunches(new Map(ls.map((l) => [l.appId, l]))));
  }, [user]);
  return launches;
}

/** The launch doc for an app: by registry id, else by matching its URL host. */
export function launchFor(app: Pick<App, 'key' | 'url'>, launches: Map<string, LaunchCheck>): LaunchCheck | undefined {
  const byId = launches.get(app.key);
  if (byId) return byId;
  const host = app.url ? hostOf(app.url) : null;
  return host ? [...launches.values()].find((l) => !!l.appUrl && hostOf(l.appUrl) === host) : undefined;
}

/** The step label for one app, reading its latest run live. */
export function useLaunchStep(l: LaunchCheck | undefined) {
  const { user } = useAuth();
  const scanId = l?.lastRun?.status === 'done' ? l.lastRun.scanId : null;
  const [run, setRun] = useState<{ id: string; run: LaunchRun | null } | null>(null);
  useEffect(() => {
    if (!user || !l || !scanId) return;
    return subscribeRun(user.uid, l.appId, scanId, (r) => setRun({ id: scanId, run: r }));
  }, [user, l, scanId]);
  return launchStep(l, run && run.id === scanId ? run.run : null);
}

export function StepChip({ l }: { l: LaunchCheck | undefined }) {
  const step = useLaunchStep(l);
  const t = TONE[step.tone];
  return (
    <span className="inline-flex items-center rounded-full px-[10px] py-[3px] text-[12.5px] font-medium whitespace-nowrap" style={{ background: t.bg, color: t.fg }}>
      {step.label}
    </span>
  );
}

/**
 * The signed-in home: "Before you launch, let us try to break in." One row per
 * app with where its Launch Check stands and one button to carry on. Adding an
 * app runs the free scan first, which then offers the Launch Check.
 */
export default function LaunchHomeScreen() {
  const router = useRouter();
  const { setModal, toast } = useApp();
  const { user } = useAuth();
  const { apps, records, loading } = useApps();
  const launches = useMyLaunches();
  const [opening, setOpening] = useState<string | null>(null);
  // URL apps can be tested; code-only uploads cannot.
  const testable = apps.filter((a) => !!a.url || !!a.latestUrlScan);

  const open = async (a: App) => {
    if (!user || opening) return;
    setOpening(a.key);
    const known = launchFor(a, launches);
    const id = known?.appId ?? (await ensureAppId(user.uid, records, { url: a.url ?? a.latestUrlScan?.target.value, githubRepo: a.githubRepo, name: a.name }));
    setOpening(null);
    if (id) router.push(`/launch?app=${encodeURIComponent(id)}`);
    else toast('Could not open that app, try again', '#DC2626');
  };

  return (
    <div className="vg-fade">
      <PageHeading
        title="Launch Check"
        subtitle="Before you launch, let us try to break in. We only read, never change your app, and we keep counts, not your records."
        right={testable.length > 0 ? <PillButton onClick={() => setModal('addApp')}>Check a new app</PillButton> : undefined}
      />
      <OverviewScanCard />

      {loading ? (
        <div className="vg-skel h-[180px] rounded-[12px]" />
      ) : testable.length === 0 ? (
        <FirstApp />
      ) : (
        <div className="flex flex-col border-t border-border">
          {testable.map((a) => {
            const l = launchFor(a, launches);
            return (
              <div key={a.key} className="flex items-center gap-4 py-[18px] border-b border-border flex-wrap">
                <GradeChip grade={a.grade as Grade | undefined} />
                <div className="min-w-0 flex-1">
                  <div className="text-[16px] font-medium truncate">{repoDisplay(a.name)}</div>
                  <div className="font-mono text-[12.5px] truncate" style={{ color: '#A3A3A3' }}>{a.url ?? a.latestUrlScan?.target.value ?? a.host}</div>
                </div>
                <StepChip l={l} />
                <PillButton variant={l?.allClearAt ? 'outline' : 'primary'} onClick={() => void open(a)} disabled={opening === a.key}>
                  {opening === a.key ? 'Opening…' : l?.allClearAt ? 'View report' : 'Continue'}
                </PillButton>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** No apps yet: one box, paste your link, free scan, then the results offer the Launch Check. */
function FirstApp() {
  const router = useRouter();
  const { toast } = useApp();
  const [url, setUrl] = useState('');
  const [starting, setStarting] = useState(false);
  const start = async () => {
    const c = checkUrl(url);
    if (!c.ok) { toast(c.error!, '#DC2626'); return; }
    setStarting(true);
    const r = await api.createScan(c.url!);
    if (r.ok && r.data.scanId) { router.push(`/scanning?scanId=${encodeURIComponent(r.data.scanId)}`); return; }
    setStarting(false);
    toast(startFailure(r.status, r.data).message, '#DC2626');
  };
  return (
    <div className="max-w-[560px] mx-auto text-center pt-6">
      <h2 className="text-[22px] font-medium tracking-[-0.02em]">Which app are you about to launch?</h2>
      <p className="text-[14.5px] text-muted mt-2 leading-[1.6]">
        Paste the link to your live app. We check it for free in about a minute and show you what we find. Then you can let us try to break in.
      </p>
      <div className="mt-6 flex items-center gap-2 rounded-[12px] border border-border bg-card px-4 h-[52px]">
        <span className="font-mono text-[14px]" style={{ color: '#A3A3A3' }}>https://</span>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void start()}
          placeholder="your-app.com"
          aria-label="Your app's link"
          className="flex-1 border-0 text-[15px] min-w-0 bg-transparent outline-none"
        />
      </div>
      <PillButton onClick={() => void start()} disabled={starting} className="w-full mt-3 h-[48px]">{starting ? 'Starting…' : 'Check my app for free'}</PillButton>
      <p className="text-[12.5px] mt-3" style={{ color: '#A3A3A3' }}>We only look at what your site shows to everyone. Nothing is changed.</p>
    </div>
  );
}

