'use client';

import { useEffect, useState } from 'react';
import { useApp } from './state';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { saveApps, upsertApp, type AppRecord } from '@/lib/scans';
import type { App } from '@/lib/hooks';
import {
  subscribeVerification,
  recordFor,
  badgeSnippet,
  badgeUrl,
  publicPageUrl,
  scopeText,
  fmtDay,
  type Verification,
  type OwnershipProof,
} from '@/lib/verification';
import { Card, SectionLabel, PillButton } from './primitives';
import { Toggle } from './ui';

/**
 * "Veilguard Verified" for one app, at the top of the hub's Overview tab. Walks
 * the owner through three steps: prove it's yours, clear what blocks it, turn on
 * the badge. Copy rule: we say what was tested and when, never "secure".
 */

const STATUS_PILL: Record<string, { label: string; bg: string; fg: string }> = {
  verified: { label: 'Verified', bg: '#F0FDF4', fg: '#15803D' },
  issues_found: { label: 'Needs a fix', bg: '#FFFBEB', fg: '#B45309' },
  expired: { label: 'Expired', bg: '#FFFBEB', fg: '#B45309' },
  unverified: { label: 'Not verified yet', bg: '#F5F5F5', fg: '#525252' },
};

const METHOD_LABEL: Record<string, string> = { dns: 'a DNS record', meta: 'a meta tag', wellknown: 'a verification file', github: 'your connected GitHub repo' };

export default function VerifiedCard({ app, records, onViewFindings, onRescan }: {
  app: App;
  records: AppRecord[];
  onViewFindings: () => void;
  onRescan: () => void;
}) {
  const { user } = useAuth();
  const { toast } = useApp();
  const record = recordFor(records, app);
  const appId = record?.id ?? null;

  // Live doc, keyed by app id so switching apps never shows the previous app's state.
  const [live, setLive] = useState<{ id: string; v: Verification | null; loaded: boolean }>({ id: '', v: null, loaded: false });
  useEffect(() => {
    if (!user || !appId) return;
    return subscribeVerification(user.uid, appId, (v) => setLive({ id: appId, v, loaded: true }));
  }, [user, appId]);
  const v = live.id === appId ? live.v : null;
  const loaded = !appId || (live.id === appId && live.loaded);

  // Proof options come from /verification/start (the token is on the doc too).
  const [proof, setProof] = useState<{ id: string; p: OwnershipProof; includedDays: number } | null>(null);
  const [busy, setBusy] = useState<null | 'start' | 'check' | 'checkout' | 'public'>(null);

  const copy = async (text: string, what: string) => {
    try { await navigator.clipboard.writeText(text); toast(`${what} copied`, '#16A34A'); } catch { toast('Could not copy, select it and copy by hand', '#C23B3F'); }
  };

  const ensureId = async (): Promise<string | null> => {
    if (appId) return appId;
    if (!user) return null;
    // A derived (not yet saved) app gets its registry entry first, same as monitoring.
    const next = upsertApp(records, { url: app.url ?? app.latestUrlScan?.target.value, githubRepo: app.githubRepo, name: app.name });
    await saveApps(user.uid, next);
    return recordFor(next, app)?.id ?? null;
  };

  const start = async () => {
    setBusy('start');
    const id = await ensureId().catch((e) => { console.error('[verified] could not save the app:', e); return null; });
    if (!id) { setBusy(null); toast('Could not start verification, try again', '#C23B3F'); return; }
    const r = await api.verificationStart(id);
    setBusy(null);
    if (!r.ok) { toast(r.data.error === 'app not found' ? 'Give it a second and try again' : 'Could not start verification, try again', '#C23B3F'); return; }
    setProof({ id, p: r.data.proof, includedDays: r.data.includedDays });
  };

  // Load the proof options once a started verification is shown (owner may come back later).
  const needProof = !!v && !v.ownership && (!proof || proof.id !== appId);
  useEffect(() => {
    if (!needProof || !appId) return;
    let cancelled = false;
    api.verificationStart(appId).then((r) => { if (!cancelled && r.ok) setProof({ id: appId, p: r.data.proof, includedDays: r.data.includedDays }); });
    return () => { cancelled = true; };
  }, [needProof, appId]);

  const check = async () => {
    if (!appId) return;
    setBusy('check');
    const r = await api.verificationCheckOwnership(appId);
    setBusy(null);
    if (r.status === 429) { toast('Too many checks, wait a minute and try again', '#D97706'); return; }
    if (r.data.ok) toast('Ownership confirmed', '#16A34A');
    else toast('We could not find it yet. Changes can take a few minutes to show up.', '#D97706');
  };

  const checkout = async () => {
    if (!appId) return;
    setBusy('checkout');
    const r = await api.verifiedCheckout(appId, `/app?key=${encodeURIComponent(app.key)}`);
    if (r.ok && r.data.url) { window.location.href = r.data.url; return; }
    setBusy(null);
    toast(r.status === 503 ? 'Checkout is not available right now, try again shortly' : 'Could not open checkout, try again', '#C23B3F');
  };

  const togglePublic = async () => {
    if (!appId || !v) return;
    setBusy('public');
    const r = await api.verificationSettings(appId, !v.public);
    setBusy(null);
    if (!r.ok) toast('Could not update the page, try again', '#C23B3F');
  };

  if (!loaded) return <div className="vg-skel h-[120px] rounded-[12px] mb-2" />;

  /* ---- not started ---- */
  if (!v) {
    return (
      <Card flat className="py-7 border-b border-border">
        <SectionLabel>Veilguard Verified</SectionLabel>
        <div className="text-[19px] font-medium mt-[8px]">Get a badge you can show customers</div>
        <p className="text-[13.5px] mt-[7px] leading-[1.55] max-w-[62ch]" style={{ color: '#737373' }}>
          Once your app passes our checks, you get a public page and a live badge for your site that says what we tested and when.
          If something changes, the badge updates on its own.
        </p>
        <div className="mt-5">
          <PillButton onClick={start} disabled={busy === 'start'}>{busy === 'start' ? 'Starting…' : 'Get verified'}</PillButton>
        </div>
      </Card>
    );
  }

  const pill = STATUS_PILL[v.status] ?? STATUS_PILL.unverified!;
  const inGrace = v.status === 'issues_found' && v.publicStatus === 'verified' && !!v.graceUntil;
  const owned = !!v.ownership;
  const tested = v.lenses.length > 0 && v.reason !== 'not_tested';
  const clear = tested && v.blocking === 0;
  const p = proof?.id === appId ? proof.p : null;
  const includedDays = proof?.id === appId ? proof.includedDays : 90;

  return (
    <Card flat className="py-7 border-b border-border">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <SectionLabel>Veilguard Verified</SectionLabel>
          <div className="text-[19px] font-medium mt-[8px] flex items-center gap-[10px] flex-wrap">
            {v.status === 'verified' ? `Tested ${fmtDay(v.lastTestedAt)}` : 'Three steps to your badge'}
            <span className="rounded-full px-[10px] py-[3px] text-[12.5px] font-medium" style={{ background: pill.bg, color: pill.fg }}>{pill.label}</span>
          </div>
          {v.status === 'verified' && v.lenses.length > 0 && (
            <p className="text-[13.5px] mt-[7px]" style={{ color: '#737373' }}>Tested: {scopeText(v.lenses)}</p>
          )}
        </div>
        {v.publicStatus === 'verified' && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={badgeUrl(v.slug)} alt="Your live Veilguard badge" height={22} className="mt-[6px]" />
        )}
      </div>

      {inGrace && (
        <p className="text-[13.5px] mt-4 rounded-[10px] px-4 py-3 max-w-[70ch]" style={{ background: '#FFFBEB', color: '#92400E' }}>
          A new issue needs fixing. Your public badge stays as it is until {fmtDay(v.graceUntil)}. Fix it and run a new scan before then.
        </p>
      )}
      {v.status === 'expired' && (
        <p className="text-[13.5px] mt-4 rounded-[10px] px-4 py-3 max-w-[70ch]" style={{ background: '#FFFBEB', color: '#92400E' }}>
          {v.reason === 'upkeep_ended'
            ? 'Your included badge period has ended. Turn on the Guard plan to keep the badge live.'
            : 'This app has not been tested in a while. Run a new scan to get verified again.'}
        </p>
      )}

      <ol className="mt-6 space-y-5">
        {/* 1. ownership */}
        <Step n={1} done={owned} title="Prove it's yours">
          {owned ? (
            <span>Confirmed with {METHOD_LABEL[v.ownership!.method] ?? 'your proof'}. Keep it in place, we check it every day.</span>
          ) : p?.kind === 'repo' ? (
            <div className="space-y-3">
              <span>Your connected GitHub repo <span className="font-mono">{p.subject}</span> confirms it.</span>
              <div><PillButton variant="outline" onClick={check} disabled={busy === 'check'}>{busy === 'check' ? 'Checking…' : 'Check now'}</PillButton></div>
            </div>
          ) : p?.kind === 'host' ? (
            <div className="space-y-3">
              <span>Add one of these to <span className="font-mono">{p.subject}</span>, then press Check now.</span>
              <ProofOption
                title="Easiest on Lovable, Bolt or Replit: add a tag to your page"
                hint="Ask your AI tool to add this line inside the <head> of your home page."
                value={p.metaTag}
                onCopy={() => copy(p.metaTag, 'Tag')}
              />
              <ProofOption
                title="Or add a DNS record (if you own the domain)"
                hint={`Type TXT, name ${p.dnsName}`}
                value={p.dnsValue}
                onCopy={() => copy(p.dnsValue, 'Record')}
              />
              <ProofOption
                title="Or upload a file"
                hint={`Serve it at ${p.wellKnownUrl}`}
                value={p.wellKnownBody}
                onCopy={() => copy(p.wellKnownBody, 'Code')}
              />
              <div><PillButton variant="outline" onClick={check} disabled={busy === 'check'}>{busy === 'check' ? 'Checking…' : 'Check now'}</PillButton></div>
            </div>
          ) : (
            <div className="vg-skel h-[60px] rounded-[10px]" />
          )}
        </Step>

        {/* 2. blocking issues */}
        <Step n={2} done={clear} title="Clear what blocks it">
          {!tested ? (
            <div className="space-y-3">
              <span>We need a recent scan of this app first.</span>
              <div><PillButton variant="outline" onClick={onRescan}>Run a scan</PillButton></div>
            </div>
          ) : v.blocking > 0 ? (
            <div className="space-y-3">
              <span>{v.blocking} {v.blocking === 1 ? 'issue needs' : 'issues need'} fixing first. Fix, re-scan, and this step clears on its own.</span>
              <div className="flex gap-[10px] flex-wrap">
                <PillButton onClick={onViewFindings}>See what to fix</PillButton>
                <PillButton variant="outline" onClick={onRescan}>Re-scan</PillButton>
              </div>
            </div>
          ) : (
            <span>Nothing blocking. Last tested {fmtDay(v.lastTestedAt)} ({scopeText(v.lenses).toLowerCase()}).</span>
          )}
        </Step>

        {/* 3. badge */}
        <Step n={3} done={!!v.entitlement && v.publicStatus === 'verified'} title="Turn on your badge">
          {!v.entitlement ? (
            <div className="space-y-3">
              <span>
                $99 once for this app. It includes your public page and a live badge for {includedDays} days.
                After that, the badge stays live while you are on the Guard plan, which keeps re-testing your app.
              </span>
              <div><PillButton onClick={checkout} disabled={busy === 'checkout'}>{busy === 'checkout' ? 'Opening checkout…' : 'Get verified for $99'}</PillButton></div>
            </div>
          ) : (
            <div className="space-y-3">
              <span>
                {v.publicStatus === 'verified'
                  ? 'Your badge is live. Paste this into your site footer.'
                  : 'Your badge turns on as soon as steps 1 and 2 are done.'}
                {' '}Included until {fmtDay(v.entitlement.includedUntil)}.
              </span>
              <ProofOption title="Badge code" value={badgeSnippet(v.slug)} onCopy={() => copy(badgeSnippet(v.slug), 'Badge code')} />
              <div className="flex items-center gap-4 flex-wrap">
                <a href={publicPageUrl(v.slug)} target="_blank" rel="noopener" className="text-[13.5px] underline underline-offset-2">Open your public page</a>
                <span className="inline-flex items-center gap-2 text-[13.5px]" style={{ color: '#525252' }}>
                  <Toggle on={v.public} onClick={() => { if (busy !== 'public') void togglePublic(); }} label="Public page" />
                  Public page {v.public ? 'on' : 'off'}
                </span>
              </div>
            </div>
          )}
        </Step>
      </ol>
    </Card>
  );
}

function Step({ n, done, title, children }: { n: number; done: boolean; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-4">
      <span
        className="shrink-0 w-[26px] h-[26px] rounded-full grid place-items-center text-[12.5px] font-medium tnum"
        style={done ? { background: '#16A34A', color: '#fff' } : { background: '#F5F5F5', color: '#525252' }}
        aria-label={done ? `Step ${n} done` : `Step ${n}`}
      >
        {done ? (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        ) : n}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-medium">{title}</div>
        <div className="text-[13.5px] mt-[5px] leading-[1.55]" style={{ color: '#737373' }}>{children}</div>
      </div>
    </li>
  );
}

function ProofOption({ title, hint, value, onCopy }: { title: string; hint?: string; value: string; onCopy: () => void }) {
  return (
    <div className="rounded-[10px] border border-border px-4 py-3 max-w-[640px]">
      <div className="text-[13.5px] font-medium" style={{ color: '#262626' }}>{title}</div>
      {hint && <div className="text-[12.5px] mt-[2px]" style={{ color: '#737373' }}>{hint}</div>}
      <div className="mt-2 flex items-center gap-3">
        <code className="font-mono text-[12px] flex-1 min-w-0 truncate rounded-[6px] px-2 py-[6px]" style={{ background: '#F5F5F5', color: '#262626' }}>{value}</code>
        <button type="button" onClick={onCopy} className="text-[12.5px] font-medium underline underline-offset-2 shrink-0 cursor-pointer">Copy</button>
      </div>
    </div>
  );
}
