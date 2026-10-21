import { describe, it, expect } from 'vitest';
import { toUiFinding, toUiCounts, isFixFirst, isGoodToHave } from './adapters';
import type { BackendFinding } from './scans';

const base: BackendFinding & { id: string } = {
  id: 'f', ruleId: 'X', category: 'injection', severity: 'high', title: 't', whyItMatters: 'w', confidence: 'high',
};
const headers = toUiFinding({
  ...base, id: 'h', ruleId: 'WEB_CONFIG_SECURITY_HEADERS', category: 'web_config', severity: 'low', goodToHave: true,
  title: 'Your site is missing 6 recommended security headers',
  headers: [{ name: 'Content-Security-Policy', stops: 'Stops injected scripts from running on your pages.' }],
});

describe('"Good to have" findings', () => {
  it('never appear in "Fix these first"', () => {
    expect(isFixFirst(headers)).toBe(false);
    // Old scans stored one finding per missing header, without the flag.
    expect(isFixFirst(toUiFinding({ ...base, ruleId: 'WEB_CONFIG_MISSING_CONTENT_SECURITY_POLICY', severity: 'medium' }))).toBe(false);
    expect(isFixFirst(toUiFinding({ ...base, ruleId: 'WEB_CONFIG_MISSING_SECURITY_HEADERS', severity: 'medium' }))).toBe(false);
  });
  it('real confirmed issues still do', () => {
    expect(isFixFirst(toUiFinding(base))).toBe(true);
    expect(isFixFirst(toUiFinding({ ...base, severity: 'low' }))).toBe(true);
    expect(isFixFirst(toUiFinding({ ...base, confidence: 'low' }))).toBe(false);
  });
  it('carry the per-header list and the flag through the adapter', () => {
    expect(headers.goodToHave).toBe(true);
    expect(headers.headers?.[0]?.name).toBe('Content-Security-Policy');
    expect(isGoodToHave({ ruleId: 'SECRETS_X' })).toBe(false);
  });
  it('are not counted as warnings while a scan is still running', () => {
    const c = toUiCounts(null, [headers, toUiFinding(base)]);
    expect(c.warnings).toBe(1);
  });
});
