'use client';

import { doc, collection, query, where, orderBy, onSnapshot, updateDoc, getDocs } from 'firebase/firestore';
import { db } from './firebase';
import { api } from './api';
import { hostOf } from './url';

/**
 * Merge fields into the user's OWN profile doc. `updateDoc` throws `not-found`
 * when `users/{uid}` was never created — and the client never creates it (the
 * doc is seeded server-side by `ensureUser`, an idempotent, existence-guarded
 * transaction, via `POST /me`). This happens whenever `/me` didn't run/succeed
 * this session (e.g. an anonymous scan later claimed). So on `not-found` we ask
 * the backend to create the doc, then retry once. `plan`/`uid` stay server-owned
 * and untouched, so firestore.rules still permit the write.
 */
async function writeUserDoc(uid: string, data: Record<string, unknown>): Promise<void> {
  const ref = doc(db(), 'users', uid);
  try {
    await updateDoc(ref, data);
  } catch (e) {
    if ((e as { code?: string }).code !== 'not-found') throw e;
    const res = await api.me();
    if (!res.ok) {
      throw new Error(
        (res.data as { error?: string })?.error || 'Could not reach the server to set up your account.',
      );
    }
    await updateDoc(ref, data);
  }
}

/** Persist the user's account-wide notification preferences (their own doc). */
export async function saveNotifications(
  uid: string,
  notifications: { email: boolean; critical: boolean; deploy: boolean; summary: boolean },
): Promise<void> {
  await writeUserDoc(uid, { notifications });
}

/** Where security alerts go (defaults server-side to the account email). */
export async function saveAlertEmail(uid: string, alertEmail: string): Promise<void> {
  await writeUserDoc(uid, { alertEmail });
}

/** Flip the user's own onboarded flag after the wizard. */
export async function markOnboarded(uid: string): Promise<void> {
  await writeUserDoc(uid, { onboarded: true });
}

/** The onboarding quiz answers we persist for segmentation. */
export interface OnboardingAnswers {
  builtWith?: string[];
  backend?: string[];
  /** True when `backend` came from the scan's detected stack, not the user's answer. */
  backendDetected?: boolean;
  /** No longer asked (short onboarding); kept so older users' answers still read. */
  handles?: string[];
  codeComfort?: string;
  scanTarget?: 'url' | 'repo' | 'upload' | '';
  shipFrequency?: string;
  /** Attribution: where the user first heard about Veilguard (multi-select). */
  heardFrom?: string[];
}

/**
 * Persist the onboarding answers + alert email onto the user's own doc and flip
 * `onboarded`. Kept as top-level fields (queryable: `onboarding.builtWith ==`,
 * `handles array-contains`). Goes through the same client write path as
 * markOnboarded — `plan`/billing stay server-owned, so firestore.rules permit it.
 */
export async function saveOnboarding(
  uid: string,
  answers: OnboardingAnswers,
  alertEmail?: string,
): Promise<void> {
  const onboarding = Object.fromEntries(
    Object.entries(answers).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0)),
  );
  await writeUserDoc(uid, {
    onboarding,
    ...(alertEmail ? { alertEmail } : {}),
    onboarded: true,
    onboardedAt: new Date().toISOString(),
  });
}

/** Raw backend shapes (mirror ../veilguard-backend). Kept loose on purpose. */
export interface BackendFinding {
  ruleId: string;
  category: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  cwe?: string;
  owasp?: string;
  title: string;
  whyItMatters: string;
  evidence?: string;
  location?: { file?: string; line?: number; url?: string };
  confidence?: 'high' | 'medium' | 'low';
  mode?: string;
  /** Severity it would have if confirmed (set on low/medium-confidence findings). */
  potentialSeverity?: 'critical' | 'high' | 'medium' | 'low' | 'info';
  /** For low-confidence findings: a concrete step to check whether it's real. */
  verifyHint?: string;
  /** Line-independent identity used for "mark as false positive". */
  fpKey?: string;
  /** The owner marked it "not an issue" for this app (excluded from the grade). */
  dismissed?: boolean;
  dismissReason?: string;
  /** Extra hardening, not a hole (e.g. missing security headers): the "Good to have" section. */
  goodToHave?: boolean;
  /** For the grouped security-headers finding: each missing header and what it stops. */
  headers?: { name: string; stops: string }[];
  /** Third-party data credit (e.g. the advisory database behind a dependency finding). */
  credit?: string;
}

/** A security check the app PASSED (positive result). No severity or fix. */
export interface PassedCheck {
  id: string;
  category: string;
  title: string;
  detail?: string;
  mode?: 'blackbox' | 'whitebox';
}

export interface ScanDoc {
  id: string;
  target: { type: 'url' | 'repo'; value: string };
  type?: 'url' | 'deep' | 'upload';
  sources?: { github?: boolean; githubRepo?: string; supabase?: boolean; url?: string };
  ownerUid?: string | null;
  /** Slice 7: 'monitor' = an automatic re-scan; `appId` ties it to a registry app. */
  /** 'launch' = a Launch Check attack run; shown on the Launch page, not as its own app or scan. */
  origin?: 'user' | 'monitor' | 'launch';
  appId?: string;
  status: 'queued' | 'running' | 'done' | 'error';
  grade?: 'A' | 'B' | 'C' | 'D' | 'F';
  score?: number;
  counts?: { critical: number; high: number; medium: number; low: number; info: number; passed: number; goodToHave?: number };
  /** Security checks the app passed (positive results) — shown as "What's solid". */
  passed?: PassedCheck[];
  /** Informational notes about how the scan ran (e.g. "History too large…"). */
  notes?: string[];
  error?: string;
  errorReason?: 'timeout' | 'unreachable' | 'empty-upload' | 'not-found' | 'needs-reconnect' | 'engine-error';
  stack?: { supabase?: boolean; firebase?: boolean; firebaseRulesInRepo?: boolean };
  /** Claude usage for this scan's AI fixes (deep/upload) — tokens + est. USD cost. */
  aiUsage?: { model?: string; calls?: number; inputTokens?: number; outputTokens?: number; estCostUsd?: number };
  createdAt: string;
  finishedAt?: string;
  progress?: { done: number; total: number; phase: string };
  /** Launch Check runs: how much the stranger-access test covered. */
  launch?: { backend: 'supabase' | 'firebase'; tablesChecked: number };
}

/** A short, muted "AI fixes · N findings · ~$X (Haiku)" label, or null if none. */
export function aiUsageLabel(u?: ScanDoc['aiUsage']): string | null {
  if (!u || !u.calls) return null;
  const cost = u.estCostUsd ?? 0;
  const money = cost > 0 && cost < 0.01 ? `$${cost.toFixed(4)}` : `$${cost.toFixed(2)}`;
  const m = (u.model || '').toLowerCase();
  const model = m.includes('haiku') ? 'Haiku' : m.includes('sonnet') ? 'Sonnet' : m.includes('opus') ? 'Opus' : 'AI';
  return `AI fixes · ${u.calls} ${u.calls === 1 ? 'finding' : 'findings'} · ~${money} (${model})`;
}

export function subscribeScan(scanId: string, cb: (scan: ScanDoc | null) => void): () => void {
  return onSnapshot(
    doc(db(), 'scans', scanId),
    (snap) => cb(snap.exists() ? ({ id: snap.id, ...snap.data() } as ScanDoc) : null),
    () => cb(null),
  );
}

export function subscribeFindings(
  scanId: string,
  cb: (findings: (BackendFinding & { id: string })[]) => void,
): () => void {
  return onSnapshot(
    collection(db(), 'scans', scanId, 'findings'),
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as BackendFinding) }))),
    () => cb([]),
  );
}

/** One-shot read of a (historical) scan's findings — used to diff against the previous scan.
 *  Returns [] on error (missing/permission-denied) so a diff can't reject unhandled. */
export async function getFindings(scanId: string): Promise<(BackendFinding & { id: string })[]> {
  try {
    const snap = await getDocs(collection(db(), 'scans', scanId, 'findings'));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as BackendFinding) }));
  } catch (e) {
    console.error('[getFindings] read failed:', e);
    return [];
  }
}

export function subscribeFinding(
  scanId: string,
  findingId: string,
  cb: (finding: (BackendFinding & { id: string }) | null) => void,
): () => void {
  return onSnapshot(
    doc(db(), 'scans', scanId, 'findings', findingId),
    (snap) => cb(snap.exists() ? ({ id: snap.id, ...(snap.data() as BackendFinding) }) : null),
    () => cb(null),
  );
}

export function subscribeMyScans(uid: string, cb: (scans: ScanDoc[]) => void): () => void {
  const q = query(collection(db(), 'scans'), where('ownerUid', '==', uid), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ScanDoc))),
    () => cb([]),
  );
}

/* -------------------------------------------------------------------------- */
/* App registry                                                               */
/*                                                                            */
/* An "app" is one project the user is protecting; it can hold a URL scan     */
/* (outside-in) and/or a Deep scan (a connected repo, inside-out). Scans stay */
/* their own Firestore docs; the registry just records which URL + repo       */
/* belong to the same project so the two lenses roll up under one card. It    */
/* lives on the user's OWN profile doc — writable by the client because       */
/* firestore.rules permit self-updates that leave `plan`/`uid` unchanged      */
/* (same door `markOnboarded` uses). No scan-pipeline or backend change.      */
/* -------------------------------------------------------------------------- */

/** How often an app is automatically re-scanned. 'push' = on every git push. */
export type Cadence = 'off' | 'push' | 'daily' | 'weekly' | 'biweekly' | 'monthly';

/** Per-app monitoring config (mirrors the backend `AppMonitoring`). */
export interface AppMonitoring {
  cadence: Cadence;
  emailAlerts: boolean;
  severity?: 'critical' | 'high';
}

export interface AppRecord {
  id: string;
  name: string;
  /** Normalized to a bare host by callers via `upsertApp`; may be a full URL. */
  url?: string;
  githubRepo?: string;
  createdAt: string;
  monitoring?: AppMonitoring;
}

/** A monitoring event (diff of one auto re-scan vs the previous). Read-only. */
export interface MonitorEvent {
  id: string;
  uid: string;
  appId: string;
  scanId: string;
  prevScanId: string | null;
  newFindings: { key: string; ruleId: string; severity: string; title: string; where?: string }[];
  resolvedFindings: { key: string; ruleId: string; severity: string; title: string; where?: string }[];
  gradeBefore: string | null;
  gradeAfter: string | null;
  alerted: boolean;
  createdAt: string;
}

/**
 * The finding keys that are STILL OPEN right now, per app, derived from the monitor
 * event history. Walk events oldest→newest; a key is "open" when it last appeared as a
 * NEW finding and "resolved" when it last appeared in resolvedFindings (last mention
 * wins, so a fixed-then-reintroduced finding reads as open again). Alerts / Monitoring
 * use this to ERASE findings that a later re-scan resolved, instead of showing the
 * immutable historical event forever.
 */
export function openFindingKeysByApp(events: MonitorEvent[]): Map<string, Set<string>> {
  const byApp = new Map<string, Map<string, boolean>>();
  const ordered = [...events].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)); // oldest→newest
  for (const e of ordered) {
    const m = byApp.get(e.appId) ?? new Map<string, boolean>();
    for (const r of e.resolvedFindings ?? []) m.set(r.key, false);
    for (const n of e.newFindings ?? []) m.set(n.key, true);
    byApp.set(e.appId, m);
  }
  const out = new Map<string, Set<string>>();
  for (const [appId, m] of byApp) {
    const open = new Set<string>();
    for (const [k, isOpen] of m) if (isOpen) open.add(k);
    out.set(appId, open);
  }
  return out;
}

/** Live list of the user's app-registry entries (from their profile doc). */
export function subscribeMyApps(uid: string, cb: (apps: AppRecord[]) => void): () => void {
  return onSnapshot(
    doc(db(), 'users', uid),
    (snap) => cb((snap.data()?.apps as AppRecord[] | undefined) ?? []),
    () => cb([]),
  );
}

/** Overwrite the whole registry array. Allowed because plan/uid are untouched. */
export async function saveApps(uid: string, apps: AppRecord[]): Promise<void> {
  await writeUserDoc(uid, { apps });
}

/**
 * Return a new registry that links `patch` (a url and/or repo) into one app:
 * merges into an existing entry that already shares the url-host or repo,
 * otherwise appends a new entry. This is how the two lenses get explicitly
 * tied together when a user adds the second scan to a project.
 */
export function upsertApp(records: AppRecord[], patch: { url?: string; githubRepo?: string; name?: string }): AppRecord[] {
  const host = patch.url ? hostOf(patch.url) : undefined;
  const idx = records.findIndex(
    (r) => (!!host && !!r.url && hostOf(r.url) === host) || (!!patch.githubRepo && r.githubRepo === patch.githubRepo),
  );
  // Firestore rejects `undefined` field values, so absent lenses are left off entirely.
  const defined = (url?: string, githubRepo?: string) => ({ ...(url ? { url } : {}), ...(githubRepo ? { githubRepo } : {}) });
  if (idx >= 0) {
    const cur = records[idx]!;
    const merged: AppRecord = { ...cur, ...defined(cur.url ?? patch.url, cur.githubRepo ?? patch.githubRepo) };
    return records.map((r, i) => (i === idx ? merged : r));
  }
  const rec: AppRecord = {
    id: crypto.randomUUID(),
    name: patch.name ?? host ?? patch.githubRepo ?? 'App',
    ...defined(patch.url, patch.githubRepo),
    createdAt: new Date().toISOString(),
  };
  return [...records, rec];
}

/**
 * The registry id for an app, saving it first when it is only derived from its
 * scans (a Launch Check needs a saved app). Null when it could not be saved.
 */
export async function ensureAppId(
  uid: string,
  records: AppRecord[],
  app: { url?: string; githubRepo?: string; name?: string; host?: string },
): Promise<string | null> {
  const match = (rs: AppRecord[]) =>
    rs.find((r) => (!!app.url && !!r.url && hostOf(r.url) === hostOf(app.url)) || (!!app.githubRepo && r.githubRepo === app.githubRepo));
  const found = match(records);
  if (found) return found.id;
  const next = upsertApp(records, { url: app.url, githubRepo: app.githubRepo, name: app.name });
  await saveApps(uid, next).catch(() => {});
  return match(next)?.id ?? null;
}

/**
 * Set an app's monitoring config, creating/linking its registry entry first if
 * needed (so monitoring works even for a derived, not-yet-saved app). The backend
 * scheduler/webhook read exactly this `monitoring` field.
 */
export async function setAppMonitoring(
  uid: string,
  records: AppRecord[],
  appLike: { url?: string; githubRepo?: string; name?: string },
  monitoring: AppMonitoring,
): Promise<void> {
  const host = appLike.url ? hostOf(appLike.url) : undefined;
  const next = upsertApp(records, appLike).map((r) => {
    const match = (!!host && !!r.url && hostOf(r.url) === host) || (!!appLike.githubRepo && r.githubRepo === appLike.githubRepo);
    return match ? { ...r, monitoring } : r;
  });
  await saveApps(uid, next);
}

/** Live monitoring events for the user (newest-first; sorted client-side, no index needed). */
export function subscribeMonitorEvents(uid: string, cb: (events: MonitorEvent[]) => void): () => void {
  return onSnapshot(
    query(collection(db(), 'monitorEvents'), where('uid', '==', uid)),
    (snap) => {
      const events = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as MonitorEvent);
      events.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      cb(events);
    },
    () => cb([]),
  );
}
