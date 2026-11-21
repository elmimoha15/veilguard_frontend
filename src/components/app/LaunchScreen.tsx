'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useApp } from './state';
import { useAuth } from '@/lib/auth';
import { useApps } from '@/lib/hooks';
import { api } from '@/lib/api';
import { hostOf } from '@/lib/url';
import { saveApps, upsertApp, subscribeScan, type ScanDoc } from '@/lib/scans';
import {
  subscribeLaunch,
  subscribeRun,
  ineligibleText,
  rememberConnectReturn,
  clearLaunchIntent,
  testedList,
  fmtDay,
  TOOL_LABEL,
  type Backend,
  type LaunchCheck,
  type LaunchInfo,
  type LaunchRun,
} from '@/lib/launch';
import { Card, SectionLabel, PageHeading, PillButton } from './primitives';

/**
 * Launch Check for one app: "Before you launch, let us try to break in."
 * Steps unlock in order: connect, confirm and pay, attack, proof, fix, check my
 * fix, launch report. Copy rules: plain English, calm, no dashes, and never say
 * an app is "secure" or "safe"; say what was tested and when.
 */

type Provider = 'supabase' | 'github';
const GREEN = '#16A34A';
const RED = '#C23B3F';

export default function LaunchScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, profile, refreshProfile } = useAuth();
  const { records, loading } = useApps();
  const { toast } = useApp();

  const appParam = params.get('app');
  const urlParam = params.get('url');
  const record = appParam
    ? records.find((r) => r.id === appParam) ?? null
    : urlParam
      ? records.find((r) => !!r.url && hostOf(r.url) === hostOf(urlParam)) ?? null
      : null;
  const appId = record?.id ?? null;

  // Arrived: the remembered after-sign-up destination has done its job.
  useEffect(() => { clearLaunchIntent(); }, []);

  // Coming from the results page with only a URL: save the app (if new), then use its id.
  useEffect(() => {
    if (!user || loading || appParam || !urlParam) return;
    let cancelled = false;
    (async () => {
      let id = records.find((r) => !!r.url && hostOf(r.url) === hostOf(urlParam))?.id;
      if (!id) {
        const next = upsertApp(records, { url: urlParam, name: hostOf(urlParam) });
        await saveApps(user.uid, next).catch(() => {});
        id = next.find((r) => !!r.url && hostOf(r.url) === hostOf(urlParam))?.id;
      }
      if (!cancelled && id) router.replace(`/launch?app=${encodeURIComponent(id)}`);
    })();
    return () => { cancelled = true; };
  }, [user, loading, appParam, urlParam, records, router]);

  // Live Launch Check doc (keyed by app so switching apps never shows stale state).
  const [live, setLive] = useState<{ id: string; l: LaunchCheck | null; loaded: boolean }>({ id: '', l: null, loaded: false });
  useEffect(() => {
    if (!user || !appId) return;
    return subscribeLaunch(user.uid, appId, (l) => setLive({ id: appId, l, loaded: true }));
  }, [user, appId]);
  const launch = live.id === appId ? live.l : null;
  const launchLoaded = live.id === appId && live.loaded;

  // Price, consent wording, tools: from /launch/prepare (which also checks eligibility).
  const [info, setInfo] = useState<{ id: string; info: LaunchInfo } | null>(null);
  const [preparing, setPreparing] = useState(false);
  const prepare = async (id: string) => {
    setPreparing(true);
    const r = await api.launchPrepare(id);
    setPreparing(false);
    if (r.ok && r.data.consentVersion) setInfo({ id, info: r.data as LaunchInfo });
    else if (r.status !== 0) toast(r.data.error || 'Could not check your app, try again', RED);
    else toast(r.data.error || 'Could not reach Veilguard, try again', RED);
  };
  const needPrepare = !!appId && launchLoaded && !(info?.id === appId);
  useEffect(() => {
    if (!needPrepare || !appId) return;
    let cancelled = false;
    api.launchPrepare(appId).then((r) => { if (!cancelled && r.ok && r.data.consentVersion) setInfo({ id: appId, info: r.data as LaunchInfo }); });
    return () => { cancelled = true; };
  }, [needPrepare, appId]);
  const meta = info?.id === appId ? info.info : null;

  // The latest run's result, and its live scan progress.
  const runId = launch?.lastRunScanId ?? null;
  const [runState, setRunState] = useState<{ id: string; run: LaunchRun | null }>({ id: '', run: null });
  useEffect(() => {
    if (!user || !appId || !runId) return;
    return subscribeRun(user.uid, appId, runId, (run) => setRunState({ id: runId, run }));
  }, [user, appId, runId]);
  const run = runState.id === runId ? runState.run : null;
  const [scanState, setScanState] = useState<{ id: string; scan: ScanDoc | null }>({ id: '', scan: null });
  useEffect(() => {
    if (!runId) return;
    return subscribeScan(runId, (scan) => setScanState({ id: runId, scan }));
  }, [runId]);
  const scan = scanState.id === runId ? scanState.scan : null;

  const [busy, setBusy] = useState<string | null>(null);

  // Paid and never tested: start the test right away, no extra button.
  const autoStarted = useRef<string | null>(null);
  useEffect(() => {
    if (!appId || !launch || autoStarted.current === appId) return;
    if (launch.entitlement?.status !== 'active' || launch.lastRun || (launch.runs ?? 0) > 0) return;
    autoStarted.current = appId;
    void api.launchRun(appId);
  }, [appId, launch]);
  const [now] = useState(() => Date.now());
  const [agree, setAgree] = useState(false);
  const [choices, setChoices] = useState<Record<string, boolean>>({});

  if (!user || loading || (urlParam && !appParam) || (appId && !launchLoaded)) return <div className="vg-skel h-[420px] rounded-[12px]" />;
  if (!appId) {
    return (
      <Card flat className="py-10 text-center">
        <p className="text-[14px] mb-4" style={{ color: '#737373' }}>We could not find that app.</p>
        <PillButton onClick={() => router.push('/apps')}>Go to my apps</PillButton>
      </Card>
    );
  }

  const conns = (profile?.connections ?? {}) as Record<string, Record<string, unknown> | undefined>;
  const appName = launch?.appName ?? record?.name ?? 'your app';
  const entitled = launch?.entitlement?.status === 'active';
  const refunded = launch?.entitlement?.status === 'refunded';
  const running = launch?.lastRun?.status === 'running' && (!scan || scan.status === 'queued' || scan.status === 'running');
  const windowOver = !!launch?.entitlement && (launch.runs ?? 0) > 0 && now > new Date(launch.entitlement.recheckUntil).getTime();
  const price = meta?.priceUsd ?? 39;

  /* ---- actions ---- */
  const connect = async (p: Provider) => {
    setBusy(`connect-${p}`);
    const label = p === 'github' ? 'GitHub' : 'Supabase';
    const res = await api.connectBegin(p);
    if (!res.ok || !res.data.redirectUrl) {
      toast(`Could not start the ${label} connection, please try again.`, RED);
      setBusy(null);
      return;
    }
    if (res.data.mock) {
      const state = new URL(res.data.redirectUrl).searchParams.get('state') ?? '';
      await api.completeMockConnect(p, state);
      await refreshProfile();
      toast(`${label} connected`, GREEN);
      setBusy(null);
      await prepare(appId);
      return;
    }
    rememberConnectReturn(`/launch?app=${encodeURIComponent(appId)}`);
    window.location.assign(res.data.redirectUrl);
  };

  const confirmAndPay = async () => {
    if (!meta) return;
    setBusy('pay');
    if (!launch?.consentId) {
      const c = await api.launchConsent(appId, meta.consentVersion);
      if (!c.ok) { setBusy(null); toast(c.data.error || 'Could not save that, try again', RED); return; }
    }
    const r = await api.launchCheckout(appId, `/launch?app=${encodeURIComponent(appId)}`);
    if (r.ok && r.data.url) { window.location.href = r.data.url; return; }
    setBusy(null);
    // Owner/testing accounts are granted straight away (no checkout).
    if (r.ok && r.data.granted) { toast('Launch Check added to your account', GREEN); return; }
    toast(r.status === 503 ? 'Checkout is not available right now, try again shortly' : r.data.error || 'Could not open checkout, try again', RED);
  };

  const startRun = async () => {
    setBusy('run');
    const r = await api.launchRun(appId);
    setBusy(null);
    if (!r.ok) toast(r.data.error || 'Could not start the test, try again', r.status === 429 ? '#D97706' : RED);
  };

  const saveChoices = async (tables: string[]) => {
    setBusy('choices');
    for (const t of tables) {
      const proof = run?.proofs.find((p) => p.table === t);
      const answer = choices[t] ?? (proof?.personal ? false : undefined);
      if (answer === undefined) continue;
      const r = await api.launchPublic(appId, t, answer);
      if (!r.ok) { toast('Could not save your answer, try again', RED); break; }
    }
    setBusy(null);
  };

  const pickTool = async (tool: string) => {
    setBusy('tool');
    const r = await api.launchTool(appId, tool);
    setBusy(null);
    if (!r.ok) toast('Could not save that, try again', RED);
  };

  const notAProblem = async (findingId: string) => {
    if (!runId) return;
    setBusy(`dismiss-${findingId}`);
    const r = await api.dismissFinding(runId, findingId, 'Marked not a problem in Launch Check');
    if (r.ok) await api.launchRefresh(appId);
    else toast('Could not save that, try again', RED);
    setBusy(null);
  };

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast('Copied', GREEN); } catch { toast('Could not copy, select it and copy by hand', RED); }
  };

  const downloadReport = async () => {
    setBusy('report');
    const r = await api.launchReport(appId);
    setBusy(null);
    if (!r.ok) toast(r.error || 'Could not download the report, try again', RED);
  };

  /* ---- which step are we on ---- */
  const step: 'connect' | 'pay' | 'attack' | 'results' =
    !launch?.eligible ? 'connect' : !entitled ? 'pay' : !run && !running ? 'attack' : 'results';

  const unanswered = run?.needsChoice ?? [];
  const toolChosen = !!launch?.tool;
  const tested = run && scan ? testedList(run, launch?.backend ?? null, scan.launch?.tablesChecked ?? null) : [];
  const allClear = !!run?.allClear && !!launch?.allClearAt;

  return (
    <div className="vg-fade">
      <PageHeading
        title="Launch Check"
        subtitle={<>Before you launch {appName}, let us try to break in. We only read, never change your app, and we keep counts, not your records.</>}
      />

      <div className="flex flex-col divide-y divide-border">
        {/* 1. Connect */}
        <Step n={1} title="Connect your app" done={!!launch?.eligible}>
          {launch?.eligible ? (
            <p>We can test this app. {launch.backend === 'supabase' && !launch.connections?.supabaseRepoRef ? 'Your connected Supabase project shows it is yours.' : 'Your connected GitHub code shows it is yours.'}</p>
          ) : (
            <div className="space-y-4">
              <p>{connectIntro(launch?.backend ?? null)}</p>
              {launch?.checkedAt && launch.ineligibleReason && launch.ineligibleReason !== 'not_connected' && (
                <p style={{ color: '#92400E' }}>{ineligibleText(launch.ineligibleReason, launch.backend)}</p>
              )}
              <div className="flex gap-[10px] flex-wrap">
                {launch?.backend === 'supabase' ? (
                  <PillButton onClick={() => void connect('supabase')} disabled={!!busy}>
                    {busy === 'connect-supabase' ? 'Connecting…' : conns.supabase ? 'Reconnect Supabase' : 'Connect Supabase'}
                  </PillButton>
                ) : (
                  <PillButton onClick={() => void connect('github')} disabled={!!busy}>
                    {busy === 'connect-github' ? 'Connecting…' : conns.github ? 'Reconnect GitHub' : 'Connect GitHub'}
                  </PillButton>
                )}
                <PillButton variant="outline" onClick={() => void prepare(appId)} disabled={preparing}>{preparing ? 'Checking…' : 'Check again'}</PillButton>
              </div>
              {launch?.backend === 'supabase' && (
                <p className="text-[13px]" style={{ color: '#737373' }}>
                  Built with Lovable Cloud? You cannot connect Supabase there, so{' '}
                  <button onClick={() => void connect('github')} disabled={!!busy} className="underline cursor-pointer text-ink">connect the GitHub code for this app</button> instead.
                </p>
              )}
              <p className="text-[12.5px]" style={{ color: '#A3A3A3' }}>We only read. We never change your app, your code or your data.</p>
            </div>
          )}
        </Step>

        {/* 2. Confirm and pay */}
        {step !== 'connect' && (
          <Step n={2} title="Confirm and start" done={entitled}>
            {refunded ? (
              <p>This Launch Check was refunded.</p>
            ) : entitled ? (
              <p>Payment received. You can check your fixes until {fmtDay(launch?.entitlement?.recheckUntil)}.</p>
            ) : (
              <div className="space-y-4">
                <p>
                  ${price} once for this app. We try to break in, show you proof of what we reached, give you one prompt that fixes it,
                  and you can check your fix as often as you need for {meta?.recheckDays ?? 30} days. When every attempt fails, you get a launch report.
                </p>
                <label className="flex gap-3 items-start text-[13.5px] max-w-[70ch] cursor-pointer" style={{ color: '#404040' }}>
                  <input type="checkbox" className="mt-[3px]" checked={agree || !!launch?.consentId} disabled={!!launch?.consentId} onChange={(e) => setAgree(e.target.checked)} />
                  <span>{meta?.consentText ?? 'I own this app and I authorise Veilguard to try to break into it to test it.'}</span>
                </label>
                <PillButton onClick={() => void confirmAndPay()} disabled={!meta || (!agree && !launch?.consentId) || busy === 'pay'}>
                  {busy === 'pay' ? 'Opening checkout…' : `Start my Launch Check for $${price}`}
                </PillButton>
              </div>
            )}
          </Step>
        )}

        {/* 3. Attack */}
        {(step === 'attack' || step === 'results') && (
          <Step n={3} title="We try to break in" done={!!run && !running}>
            {running ? (
              <Progress scan={scan} />
            ) : launch?.lastRun?.status === 'error' ? (
              <div className="space-y-3">
                <p>The test could not finish. Nothing was changed in your app. Please try again.</p>
                <PillButton onClick={() => void startRun()} disabled={busy === 'run'}>Try again</PillButton>
              </div>
            ) : !run ? (
              <div className="space-y-3">
                <p>{launch?.backend === 'code' ? 'We check your code and your live site.' : 'We try to read your database the way a stranger on the internet would, and check your code and your live site.'} It takes a minute or two.</p>
                <PillButton onClick={() => void startRun()} disabled={busy === 'run'}>{busy === 'run' ? 'Starting…' : 'Start the test'}</PillButton>
              </div>
            ) : (
              <p>Last tested {fmtDay(run.testedAt)}.</p>
            )}
          </Step>
        )}

        {/* 4. Proof */}
        {run && !running && (
          <Step n={4} title="What we got into" done={run.proofs.length === 0 && run.issues.length === 0}>
            {run.proofs.length === 0 && run.issues.length === 0 ? (
              <p>We could not get in through any of these tests.</p>
            ) : (
              <div className="space-y-3">
                {run.proofs.map((p) => (
                  <div key={p.key} className="rounded-[10px] border border-border px-4 py-3">
                    <div className="text-[14px] font-medium" style={{ color: p.publicByChoice ? '#525252' : '#262626' }}>{p.sentence}</div>
                    {p.publicByChoice === true && <div className="text-[12.5px] mt-1" style={{ color: '#737373' }}>You chose to keep this public.</div>}
                    {p.publicByChoice === false && <div className="text-[12.5px] mt-1" style={{ color: '#737373' }}>You chose to keep this private. The prompt below closes it.</div>}
                  </div>
                ))}
                {run.issues.map((i) => (
                  <div key={i.key} className="rounded-[10px] border border-border px-4 py-3 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium" style={{ color: '#262626' }}>{i.title}</div>
                      <div className="text-[12.5px] mt-1" style={{ color: '#737373' }}>{i.whyItMatters}{i.where ? ` (${i.where})` : ''}</div>
                      {i.credit && <div className="text-[11.5px] mt-1" style={{ color: '#A3A3A3' }}>{i.credit}</div>}
                    </div>
                    <button type="button" className="text-[12.5px] underline underline-offset-2 shrink-0 cursor-pointer" style={{ color: '#525252' }} onClick={() => void notAProblem(i.findingId)} disabled={!!busy}>
                      {busy === `dismiss-${i.findingId}` ? 'Saving…' : 'Not a problem'}
                    </button>
                  </div>
                ))}
                {run.ownerDismissed.length > 0 && (
                  <p className="text-[12.5px]" style={{ color: '#A3A3A3' }}>Marked not a problem by you: {run.ownerDismissed.join(', ')}.</p>
                )}
              </div>
            )}
          </Step>
        )}

        {/* 4b. Public by choice */}
        {run && !running && unanswered.length > 0 && (
          <Step n={5} title="One quick question" done={false}>
            <div className="space-y-4">
              <p>Before we write your fix: should anyone on the internet be able to see these?</p>
              {unanswered.map((t) => {
                const proof = run.proofs.find((p) => p.table === t);
                const answer = choices[t] ?? (proof?.personal ? false : undefined);
                return (
                  <div key={t} className="rounded-[10px] border border-border px-4 py-3">
                    <div className="text-[14px] font-medium" style={{ color: '#262626' }}>Your {t} {proof?.kind === 'collection' ? 'collection' : 'table'}</div>
                    {proof?.personal && (
                      <div className="text-[12.5px] mt-1" style={{ color: '#737373' }}>
                        {proof.personalHints.length ? `It has fields like ${proof.personalHints.slice(0, 3).join(', ')}, so we suggest keeping it private.` : 'It looks like it holds personal details, so we suggest keeping it private.'}
                      </div>
                    )}
                    <div className="mt-3 flex gap-[10px] flex-wrap">
                      <ChoiceButton active={answer === false} onClick={() => setChoices((c) => ({ ...c, [t]: false }))}>No, keep it private</ChoiceButton>
                      <ChoiceButton active={answer === true} onClick={() => setChoices((c) => ({ ...c, [t]: true }))}>Yes, it is public on purpose</ChoiceButton>
                    </div>
                  </div>
                );
              })}
              <PillButton
                onClick={() => void saveChoices(unanswered)}
                disabled={busy === 'choices' || unanswered.some((t) => (choices[t] ?? (run.proofs.find((p) => p.table === t)?.personal ? false : undefined)) === undefined)}
              >
                {busy === 'choices' ? 'Saving…' : 'Save my answers'}
              </PillButton>
            </div>
          </Step>
        )}

        {/* 5. Fix */}
        {run && !running && unanswered.length === 0 && (run.prompt || run.manualSteps.length > 0) && !run.allClear && (
          <Step n={5} title="Fix it with one prompt" done={false}>
            <div className="space-y-4">
              {!toolChosen ? (
                <>
                  <p>Which tool did you build {appName} with? We write the prompt for it.</p>
                  <div className="flex gap-[8px] flex-wrap">
                    {Object.entries(TOOL_LABEL).map(([k, label]) => (
                      <ChoiceButton key={k} active={false} onClick={() => void pickTool(k)}>{label}</ChoiceButton>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-[13px] rounded-full px-[10px] py-[3px]" style={{ background: '#F5F5F5', color: '#262626' }}>
                      Written for {TOOL_LABEL[launch?.tool ?? 'other']}
                    </span>
                    <select
                      aria-label="Change tool"
                      className="text-[12.5px] border border-border rounded-[8px] px-2 py-1 bg-transparent"
                      value={launch?.tool ?? 'other'}
                      onChange={(e) => void pickTool(e.target.value)}
                    >
                      {Object.entries(TOOL_LABEL).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                    </select>
                  </div>
                  {run.prompt && (
                    <div>
                      <p className="mb-2">Paste this into {TOOL_LABEL[launch?.tool ?? 'other']} as one message:</p>
                      <pre className="whitespace-pre-wrap text-[12.5px] leading-[1.55] rounded-[10px] px-4 py-3 max-h-[340px] overflow-auto" style={{ background: '#F5F5F5', color: '#262626' }}>{run.prompt}</pre>
                      <div className="mt-3"><PillButton onClick={() => void copy(run.prompt!)}>Copy the prompt</PillButton></div>
                    </div>
                  )}
                  {run.manualSteps.length > 0 && (
                    <div className="space-y-3">
                      <SectionLabel>Only you can do this</SectionLabel>
                      {run.manualSteps.map((m) => (
                        <div key={m.key}>
                          <div className="text-[14px] font-medium" style={{ color: '#262626' }}>{m.title}</div>
                          <ol className="list-decimal pl-5 mt-1 space-y-1">{m.steps.map((s) => <li key={s}>{s}</li>)}</ol>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </Step>
        )}

        {/* 6. Check my fix */}
        {run && !running && unanswered.length === 0 && entitled && (
          <Step n={6} title="Check my fix" done={allClear}>
            <div className="space-y-4">
              {run.status && run.status.length > 0 && (
                <div className="space-y-2">
                  {run.status.map((s) => (
                    <div key={s.key} className="rounded-[10px] border border-border px-4 py-3">
                      <div className="flex items-start justify-between gap-3">
                        <span className="text-[14px]" style={{ color: '#262626' }}>{s.title}</span>
                        <span className="text-[12.5px] font-medium shrink-0 rounded-full px-[9px] py-[2px]" style={s.state === 'fixed' ? { background: '#F0FDF4', color: '#15803D' } : { background: '#FFFBEB', color: '#B45309' }}>
                          {s.state === 'fixed' ? 'Fixed' : s.state === 'new' ? 'New' : 'Not yet'}
                        </span>
                      </div>
                      {s.followUpPrompt && (
                        <div className="mt-2">
                          <pre className="whitespace-pre-wrap text-[12px] leading-[1.5] rounded-[8px] px-3 py-2" style={{ background: '#F5F5F5', color: '#262626' }}>{s.followUpPrompt}</pre>
                          <button type="button" className="mt-2 text-[12.5px] underline underline-offset-2 cursor-pointer" onClick={() => void copy(s.followUpPrompt!)}>Copy this follow up</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {!allClear && (
                windowOver ? (
                  <p>Your {meta?.recheckDays ?? 30} days of checks have ended.</p>
                ) : (
                  <>
                    <p>After you paste the prompt, publish your app so the change goes live. Then we run the same tests again.</p>
                    <PillButton onClick={() => void startRun()} disabled={busy === 'run'}>{busy === 'run' ? 'Starting…' : 'Check my fix'}</PillButton>
                  </>
                )
              )}
            </div>
          </Step>
        )}

        {/* 7. Launch report */}
        {allClear && run && (
          <Card flat className="py-8" id="report">
            <SectionLabel>Launch report</SectionLabel>
            <div className="text-[22px] font-semibold mt-2" style={{ color: '#15803D' }}>All break in attempts failed.</div>
            <p className="text-[14px] mt-1" style={{ color: '#737373' }}>Tested on {fmtDay(run.testedAt)}.</p>
            {tested.length > 0 && (
              <div className="mt-5">
                <div className="text-[14px] font-medium">What we tested</div>
                <ul className="list-disc pl-5 mt-2 space-y-1 text-[13.5px]" style={{ color: '#404040' }}>{tested.map((t) => <li key={t}>{t}</li>)}</ul>
              </div>
            )}
            {run.publicTables.length > 0 && <p className="text-[13.5px] mt-4" style={{ color: '#525252' }}>Public by choice: {run.publicTables.join(', ')}.</p>}
            {run.ownerDismissed.length > 0 && <p className="text-[13.5px] mt-2" style={{ color: '#525252' }}>Marked not a problem by the owner: {run.ownerDismissed.join(', ')}.</p>}
            <p className="text-[12.5px] mt-4 max-w-[70ch]" style={{ color: '#A3A3A3' }}>
              This covers the tests listed above, on that date. It is not a guarantee that the app cannot be attacked. Run a new check after big changes.
            </p>
            <div className="mt-5 flex gap-[10px] flex-wrap">
              <PillButton onClick={() => void downloadReport()} disabled={busy === 'report'}>{busy === 'report' ? 'Preparing…' : 'Download the report (PDF)'}</PillButton>
              {!windowOver && <PillButton variant="outline" onClick={() => void startRun()} disabled={busy === 'run'}>Test again</PillButton>}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <Card flat className="py-7">
      <div className="flex gap-4">
        <span
          className="shrink-0 w-[28px] h-[28px] rounded-full grid place-items-center text-[13px] font-medium tnum"
          style={done ? { background: GREEN, color: '#fff' } : { background: '#F5F5F5', color: '#525252' }}
          aria-label={done ? `Step ${n} done` : `Step ${n}`}
        >
          {done ? <svg width="13" height="13" viewBox="0 0 24 24" fill="none"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg> : n}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[17px] font-medium">{title}</div>
          <div className="text-[14px] mt-[6px] leading-[1.6]" style={{ color: '#525252' }}>{children}</div>
        </div>
      </div>
    </Card>
  );
}

function ChoiceButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="rounded-full px-[14px] py-[7px] text-[13px] font-medium border cursor-pointer"
      style={active ? { background: '#0A0A0A', color: '#fff', borderColor: '#0A0A0A' } : { background: '#fff', color: '#262626', borderColor: '#E5E5E5' }}
    >
      {children}
    </button>
  );
}

function Progress({ scan }: { scan: ScanDoc | null }) {
  const p = scan?.progress;
  const pct = p && p.total > 0 ? Math.min(100, Math.round((p.done / p.total) * 100)) : null;
  return (
    <div className="space-y-3 max-w-[520px]">
      <p>We are trying to get in now. This takes a minute or two. You can leave this page; we keep going.</p>
      <div className="h-[6px] rounded-full overflow-hidden" style={{ background: '#F0F0F0' }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${pct ?? 15}%`, background: '#0A0A0A' }} />
      </div>
      <p className="text-[12.5px]" style={{ color: '#A3A3A3' }}>{p?.phase ? `Working on: ${p.phase}` : 'Getting started'}</p>
    </div>
  );
}

/** What to connect, in plain words, for the database we saw behind the app. */
function connectIntro(backend: Backend | null): string {
  if (backend === 'supabase') return 'Your app keeps its data in Supabase. Connect it with one click. This shows us the app is yours and lets us test it.';
  if (backend === 'firebase') return 'Your app keeps its data in Firebase. Connect the GitHub code for this app with one click. This shows us the app is yours and lets us test it.';
  return 'We could not see a database behind your app, so we check its code and its live site. Connect the GitHub code for this app with one click. This shows us the app is yours.';
}

