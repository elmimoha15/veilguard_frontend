'use client';

import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { db } from './firebase';

/**
 * Launch Check: "Before you launch, let us try to break in." One-time per app.
 * The state lives in `launchChecks/{uid}__{appId}` (+ `/runs/{scanId}`), written
 * ONLY by the backend; the client reads it live and calls the API to act.
 */

export type Backend = 'supabase' | 'firebase';
export type IneligibleReason = 'no_backend' | 'firebase_needs_github' | 'project_mismatch' | 'not_connected' | 'unreachable';

export interface LaunchCheck {
  uid: string;
  appId: string;
  appName: string;
  appUrl: string | null;
  backend: Backend | null;
  connections: { supabaseRef?: string; githubRepo?: string; supabaseRepoRef?: string };
  eligible: boolean;
  ineligibleReason: IneligibleReason | null;
  checkedAt: string | null;
  entitlement: { status: 'active' | 'refunded'; source: string; purchasedAt: string; recheckUntil: string } | null;
  consentId: string | null;
  tool: string | null;
  publicByChoice: Record<string, { public: boolean; at: string }>;
  firstRunScanId: string | null;
  lastRunScanId: string | null;
  runs: number;
  runsByDay: { date: string; count: number };
  lastRun: { scanId: string; status: 'running' | 'done' | 'error'; at: string } | null;
  allClearAt: string | null;
}

export interface LaunchProof {
  key: string;
  table: string;
  kind: 'table' | 'collection';
  sentence: string;
  count: number | null;
  approximate: boolean;
  empty: boolean;
  personal: boolean;
  personalHints: string[];
  publicByChoice: boolean | null;
}

export interface LaunchRun {
  scanId: string;
  kind: 'first' | 'recheck';
  testedAt: string;
  tested: { database: boolean; code: boolean; outside: boolean };
  proofs: LaunchProof[];
  issues: { key: string; title: string; severity: string; whyItMatters: string; where?: string; findingId: string; credit?: string }[];
  needsChoice: string[];
  prompt: string | null;
  promptTool: string | null;
  manualSteps: { key: string; title: string; steps: string[] }[];
  status: { key: string; title: string; state: 'fixed' | 'not_yet' | 'new'; followUpPrompt?: string }[] | null;
  publicTables: string[];
  ownerDismissed: string[];
  allClear: boolean;
}

/** Extras returned by POST /launch/prepare. */
export interface LaunchInfo {
  priceUsd: number;
  recheckDays: number;
  runsLeftToday: number;
  consentText: string;
  consentVersion: string;
  tools: string[];
}

export function subscribeLaunch(uid: string, appId: string, cb: (l: LaunchCheck | null) => void): () => void {
  return onSnapshot(
    doc(db(), 'launchChecks', `${uid}__${appId}`),
    (snap) => cb(snap.exists() && (snap.data() as LaunchCheck).uid ? (snap.data() as LaunchCheck) : null),
    () => cb(null),
  );
}

export function subscribeRun(uid: string, appId: string, scanId: string, cb: (r: LaunchRun | null) => void): () => void {
  return onSnapshot(
    doc(db(), 'launchChecks', `${uid}__${appId}`, 'runs', scanId),
    (snap) => cb(snap.exists() ? (snap.data() as LaunchRun) : null),
    () => cb(null),
  );
}

/** Every Launch Check the signed-in user has (rules allow listing only their own). */
export function subscribeMyLaunches(uid: string, cb: (ls: LaunchCheck[]) => void): () => void {
  return onSnapshot(
    query(collection(db(), 'launchChecks'), where('uid', '==', uid)),
    (snap) => cb(snap.docs.map((d) => d.data() as LaunchCheck)),
    () => cb([]),
  );
}

export type StepTone = 'todo' | 'attention' | 'busy' | 'done';
export interface LaunchStep { label: string; tone: StepTone }

/**
 * Where one app's Launch Check stands, in a few plain words. Shared by the
 * Launch Check home and the sidebar so both always say the same thing.
 */
export function launchStep(l: LaunchCheck | null | undefined, run?: LaunchRun | null): LaunchStep {
  if (!l || !l.eligible) return { label: 'Connect your app', tone: 'todo' };
  if (l.entitlement?.status === 'refunded') return { label: 'Refunded', tone: 'todo' };
  if (!l.entitlement) return { label: 'Ready to start', tone: 'todo' };
  if (l.lastRun?.status === 'running') return { label: 'Testing now', tone: 'busy' };
  if (!l.lastRun) return { label: 'Ready to test', tone: 'todo' };
  if (l.lastRun.status === 'error') return { label: 'The last test did not finish', tone: 'attention' };
  if (l.allClearAt) return { label: `All clear, tested on ${fmtDay(l.allClearAt)}`, tone: 'done' };
  if (!run) return { label: 'Tested', tone: 'busy' };
  if (run.needsChoice.length > 0) return { label: 'One quick question', tone: 'attention' };
  const open = run.proofs.filter((p) => p.publicByChoice !== true).length + run.issues.length;
  if (open > 0) return { label: `${open} problem${open === 1 ? '' : 's'} found`, tone: 'attention' };
  return { label: `Tested on ${fmtDay(run.testedAt)}`, tone: 'done' };
}

export const TOOL_LABEL: Record<string, string> = {
  lovable: 'Lovable',
  bolt: 'Bolt',
  cursor: 'Cursor',
  replit: 'Replit',
  v0: 'v0',
  'claude-code': 'Claude Code',
  windsurf: 'Windsurf',
  other: 'another tool',
};

/** Plain-English reason we can't test an app (yet). */
export function ineligibleText(reason: IneligibleReason | null, backend: Backend | null): string {
  switch (reason) {
    case 'not_connected':
      return backend === 'supabase' ? 'Connect your Supabase project so we can confirm the app is yours. Built with Lovable Cloud? Connect the GitHub repo with its code instead.' : 'Connect your app so we can confirm it is yours.';
    case 'project_mismatch':
      return backend === 'firebase'
        ? 'The connected GitHub repo uses a different Firebase project than your live app. Connect the repo for this app.'
        : 'The connected Supabase project is not the one your live app uses. Connect the project this app uses, or the GitHub repo with its code.';
    case 'firebase_needs_github':
      return 'Your app runs on Firebase. Connect the GitHub repo with its code so we can confirm it is yours.';
    case 'unreachable':
      return 'We could not reach your app. Check the link works, then try again.';
    case 'no_backend':
    default:
      return 'Launch Check works with apps on Supabase, or on Firebase with your code on GitHub. Your free scan results still apply.';
  }
}

const AFTER_SIGNUP = 'vg_after_signup';

/** Remember where to go after sign-up and onboarding (the offer on the free results page). */
export function rememberLaunchIntent(path: string): void {
  try { localStorage.setItem(AFTER_SIGNUP, path); } catch { /* storage blocked: they land on the dashboard */ }
}

/**
 * The remembered destination, left in place: the auth gate can bounce a freshly
 * onboarded user through /onboarding once more before the profile updates, so
 * the Launch page clears it on arrival (clearLaunchIntent). Only in-app Launch
 * paths are honoured.
 */
export function peekLaunchIntent(): string | null {
  try {
    const v = localStorage.getItem(AFTER_SIGNUP);
    return v && v.startsWith('/launch?') ? v : null;
  } catch {
    return null;
  }
}
export function clearLaunchIntent(): void {
  try { localStorage.removeItem(AFTER_SIGNUP); } catch { /* ignore */ }
}

const AFTER_CONNECT = 'vg_after_connect';

/** OAuth connects return to /settings in a full-window flow; this brings the user back to their Launch page. */
export function rememberConnectReturn(path: string): void {
  try { sessionStorage.setItem(AFTER_CONNECT, path); } catch { /* ignore */ }
}
export function takeConnectReturn(): string | null {
  try {
    const v = sessionStorage.getItem(AFTER_CONNECT);
    sessionStorage.removeItem(AFTER_CONNECT);
    return v && v.startsWith('/launch?') ? v : null;
  } catch {
    return null;
  }
}

const fmt = (n: number) => n.toLocaleString('en-US');
export const fmtDay = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '';

/** What a run actually tested, in plain words (Stage 1: database + code + live site). */
export function testedList(run: LaunchRun, backend: Backend | null, tablesChecked: number | null): string[] {
  const what = backend === 'firebase' ? 'collection' : 'table';
  const out: string[] = [];
  if (run.tested.database) out.push(`A stranger reading your database: we tried to read ${tablesChecked === null ? 'every' : fmt(tablesChecked)} ${what}${tablesChecked === 1 ? '' : 's'} without signing in, using only the public key your app already shares with every visitor.`);
  if (run.tested.code) out.push('Your code: leaked secret keys, missing login checks on server routes, injection risks, unchecked payment webhooks and risky settings.');
  if (run.tested.outside) out.push('Your live site: secret keys in the code sent to visitors, files that should never be public, and browser settings.');
  return out;
}
