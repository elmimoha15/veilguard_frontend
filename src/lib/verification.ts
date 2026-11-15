'use client';

import { doc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { hostOf } from './url';
import type { AppRecord } from './scans';

/**
 * "Veilguard Verified": a per-app verification the owner can show customers as a
 * public page + live badge. The state lives in `verifications/{uid}__{appId}`,
 * written ONLY by the backend (firestore.rules); the client just reads it live.
 */

export type VerificationStatus = 'unverified' | 'issues_found' | 'verified' | 'expired';
export type PublicStatus = 'verified' | 'not_verified' | 'expired';
export type Lens = 'outside' | 'code' | 'database';
export type VerificationReason = 'no_ownership' | 'no_entitlement' | 'not_tested' | 'blocking' | 'stale' | 'upkeep_ended' | null;

export interface Verification {
  uid: string;
  appId: string;
  slug: string;
  appName: string;
  displayName: string;
  status: VerificationStatus;
  reason?: VerificationReason;
  ownership: { method: 'dns' | 'meta' | 'wellknown' | 'github'; subject: string; verifiedAt: string; failures?: number } | null;
  ownershipToken: string;
  entitlement: { source: 'polar' | 'manual'; grantedAt: string; includedUntil: string } | null;
  blocking: number;
  lenses: Lens[];
  lastTestedAt: string | null;
  verifiedAt: string | null;
  publicStatus: PublicStatus;
  publicTestedAt: string | null;
  publicLenses: Lens[];
  graceUntil: string | null;
  public: boolean;
}

/** How to prove ownership, as returned by POST /verification/start. */
export type OwnershipProof =
  | { kind: 'host'; subject: string; dnsName: string; dnsValue: string; metaTag: string; wellKnownUrl: string; wellKnownBody: string }
  | { kind: 'repo'; subject: string };

export interface OwnerVerification extends Verification {
  proof: OwnershipProof;
  includedDays: number;
}

/** The public page's data (GET /public/verification/:slug). Never contains findings. */
export interface PublicVerification {
  slug: string;
  appName: string;
  displayName: string;
  status: PublicStatus;
  testedAt: string | null;
  verifiedSince: string | null;
  lenses: Lens[];
  scope: string;
  outsideOnly: boolean;
  checks: string[];
  indexable: boolean;
}

/** Live owner view of one app's verification (null until it is started). */
export function subscribeVerification(uid: string, appId: string, cb: (v: Verification | null) => void): () => void {
  return onSnapshot(
    doc(db(), 'verifications', `${uid}__${appId}`),
    (snap) => cb(snap.exists() && (snap.data() as Verification).slug ? (snap.data() as Verification) : null),
    () => cb(null),
  );
}

/** The registry record (id) behind a hub app, matched the same way upsertApp links lenses. */
export function recordFor(records: AppRecord[], app: { url?: string; host: string; githubRepo?: string }): AppRecord | null {
  return (
    records.find((r) => (!!r.url && hostOf(r.url) === app.host) || (!!app.githubRepo && r.githubRepo === app.githubRepo)) ?? null
  );
}

const BASE = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8787';
const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://veilguard.dev';

export const publicPageUrl = (slug: string) => `${SITE}/verified/${slug}`;
export const badgeUrl = (slug: string) => `${BASE}/badge/${slug}.svg`;

/** Copy-paste embed for the owner's site footer. */
export function badgeSnippet(slug: string): string {
  return `<a href="${publicPageUrl(slug)}" target="_blank" rel="noopener"><img src="${badgeUrl(slug)}" alt="Tested by Veilguard" height="22"></a>`;
}

const LENS_WORD: Record<Lens, string> = { outside: 'from the outside', code: 'code', database: 'database' };

/** e.g. "From the outside" / "From the outside, code and database". */
export function scopeText(lenses: Lens[]): string {
  const words = lenses.map((l) => LENS_WORD[l]);
  if (words.length === 0) return '';
  const joined = words.length === 1 ? words[0]! : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}

export const fmtDay = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '';
