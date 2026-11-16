import type { BackendFinding, ScanDoc } from './scans';

/**
 * Map the backend's data shapes onto the shapes the (already-built) design
 * components expect. The design uses three severity buckets (CRITICAL / WARNING
 * / PASSED); the engine uses five, we bucket high/medium/low into WARNING.
 */
export type UiSev = 'CRITICAL' | 'WARNING' | 'PASSED';

export type UiConfidence = 'high' | 'medium' | 'low';

export interface UiFinding {
  id: string; // Firestore finding doc id (stable, used for detail route)
  ruleId: string;
  sev: UiSev;
  severity: BackendFinding['severity'];
  confidence: UiConfidence; // 'low' = "possible — verify" (a downgraded/uncertain finding)
  color: string;
  cat: string;
  title: string;
  what: string; // whyItMatters (plain-English impact)
  where: string;
  evidence?: string;
  cwe?: string;
  status: 'open';
  /** Marked "not an issue" by the owner: shown only in the collapsed Dismissed list. */
  dismissed: boolean;
  dismissReason?: string;
  potentialSeverity?: BackendFinding['severity'];
  verifyHint?: string;
  /** Extra hardening (e.g. security headers): the collapsed "Good to have" section, never urgent. */
  goodToHave: boolean;
  headers?: { name: string; stops: string }[];
  /** Third-party data credit, shown with the finding (the data's license asks for it). */
  credit?: string;
}

/** Findings that count: everything the owner hasn't dismissed as a false positive. */
export function activeFindings<T extends { dismissed?: boolean }>(list: T[]): T[] {
  return list.filter((f) => !f.dismissed);
}

/**
 * "Good to have" hardening. Scans from before the grouping stored one finding per
 * missing header (WEB_CONFIG_MISSING_*) without the flag; those count too.
 */
export function isGoodToHave(f: { goodToHave?: boolean; ruleId?: string }): boolean {
  return f.goodToHave === true || /^WEB_CONFIG_MISSING_/.test(f.ruleId ?? '');
}

/** The intro line shown with every "Good to have" section. */
export const GOOD_TO_HAVE_INTRO = 'Extra hardening. Not urgent, but worth adding.';

/** A finding is "confirmed" unless it's low-confidence (a possible/verify note). */
export function isConfirmed(f: UiFinding): boolean {
  return f.confidence !== 'low';
}

/**
 * Can this finding appear in the dashboard's "Fix these first"? Real, confirmed
 * issues only: never passes, "possible: verify" notes, or "Good to have" hardening.
 */
export function isFixFirst(f: UiFinding): boolean {
  return f.sev !== 'PASSED' && isConfirmed(f) && !f.goodToHave;
}

export const SEV_COLOR: Record<UiSev, string> = {
  CRITICAL: '#DC2626',
  WARNING: '#D97706',
  PASSED: '#16A34A',
};

function toUiSev(sev: BackendFinding['severity']): UiSev {
  if (sev === 'critical') return 'CRITICAL';
  if (sev === 'info') return 'PASSED';
  return 'WARNING'; // high / medium / low
}

function humanizeCategory(cat: string): string {
  const map: Record<string, string> = {
    secrets: 'Secrets',
    database: 'Database (RLS)',
    auth: 'Auth',
    injection: 'Injection',
    api_webhooks: 'APIs & Webhooks',
    web_config: 'Web / Config',
    dependencies: 'Dependencies',
    ai_specific: 'AI-specific',
    platform: 'Platform',
    business_logic: 'Business logic',
  };
  return map[cat] ?? cat;
}

function locationString(loc?: BackendFinding['location']): string {
  if (!loc) return '';
  if (loc.file) return `${loc.file}${loc.line ? `:${loc.line}` : ''}`;
  return loc.url ?? '';
}

function toUiConfidence(c?: string): UiConfidence {
  return c === 'low' || c === 'medium' || c === 'high' ? c : 'high';
}

export function toUiFinding(f: BackendFinding & { id: string }): UiFinding {
  const sev = toUiSev(f.severity);
  return {
    id: f.id,
    ruleId: f.ruleId,
    sev,
    severity: f.severity,
    confidence: toUiConfidence(f.confidence),
    color: SEV_COLOR[sev],
    cat: humanizeCategory(f.category),
    title: f.title,
    what: f.whyItMatters,
    where: locationString(f.location),
    evidence: f.evidence,
    cwe: f.cwe,
    status: 'open',
    dismissed: !!f.dismissed,
    dismissReason: f.dismissReason,
    potentialSeverity: f.potentialSeverity,
    verifyHint: f.verifyHint,
    goodToHave: isGoodToHave(f),
    headers: f.headers,
    credit: f.credit,
  };
}

/** Severity buckets the design's grade hero shows. */
export interface UiCounts {
  critical: number;
  warnings: number;
  passed: number;
  total: number;
}

export function toUiCounts(scan: ScanDoc | null, findings: UiFinding[]): UiCounts {
  if (scan?.counts) {
    const c = scan.counts;
    return { critical: c.critical, warnings: c.high + c.medium + c.low, passed: c.passed, total: findings.length };
  }
  // Derive from findings while the scan is still running ("Good to have" is counted apart).
  findings = findings.filter((f) => !f.goodToHave);
  const critical = findings.filter((f) => f.sev === 'CRITICAL').length;
  const warnings = findings.filter((f) => f.sev === 'WARNING').length;
  const passed = findings.filter((f) => f.sev === 'PASSED').length;
  return { critical, warnings, passed, total: findings.length };
}

export const GRADE_COLOR: Record<string, string> = {
  A: '#16A34A',
  B: '#16A34A',
  C: '#D97706',
  D: '#DC2626',
  F: '#DC2626',
};
