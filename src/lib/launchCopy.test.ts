import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseFlags, flagOn } from './flags';
import { PLANS, FAQS } from '@/content/landing';

/** Text a customer reads on the Launch Check screens, the offer and the landing hero. */
const FILES = [
  'src/components/app/LaunchScreen.tsx',
  'src/lib/launch.ts',
  'src/components/sections/LaunchSteps.tsx',
  'src/components/sections/Hero.tsx',
  'src/components/sections/FinalCta.tsx',
  'src/components/app/ResultsScreen.tsx',
  'src/components/app/ScanResultScreen.tsx',
  'src/components/app/LaunchHomeScreen.tsx',
  'src/components/app/FindingDetailScreen.tsx',
  'src/components/preview/screens.tsx',
  'src/components/preview/dummy.ts',
  'src/components/preview/PreviewShell.tsx',
];

/** Visible copy only: JSX text and string literals, without code comments. */
function copyOf(path: string): string {
  const src = readFileSync(path, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1');
  const strings = [...src.matchAll(/(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)].map((m) => m[2]);
  const jsxText = [...src.matchAll(/>([^<>{}]+)</g)].map((m) => m[1]);
  return [...strings, ...jsxText].join('\n');
}

describe('Launch Check copy rules', () => {
  const texts = [
    ...FILES.map((f) => ({ f, t: copyOf(f) })),
    { f: 'landing PLANS', t: JSON.stringify(PLANS[1]) },
    { f: 'launch FAQs', t: JSON.stringify(FAQS.filter((q) => /Launch Check|change my app/.test(q.q))) },
  ];
  it('actually reads the visible copy', () => {
    expect(copyOf('src/components/app/LaunchScreen.tsx')).toContain('Check my fix');
    expect(copyOf('src/components/sections/Hero.tsx')).toContain('let us try to break in.');
  });
  it.each(texts)('$f has no em or en dashes', ({ t }) => {
    expect(t).not.toMatch(/[—–]/);
  });
  it.each(texts)('$f never claims an app is secure, safe or unhackable', ({ t }) => {
    expect(t).not.toMatch(/\b(secure|unhackable)\b/i);
    expect(t).not.toMatch(/\bis safe\b|\bare safe\b|\bsafe to launch\b/i);
  });
  it('the paid plan is one time, $39, no subscription', () => {
    expect(PLANS.map((p) => p.name)).toEqual(['Free scan', 'Launch Check']);
    expect(PLANS[1]).toMatchObject({ price: '$39', cadence: 'once per app' });
  });
});

describe('feature flags', () => {
  it('parses a comma list', () => {
    expect([...parseFlags(' heatmap, monitoring ,')]).toEqual(['heatmap', 'monitoring']);
    expect(parseFlags(undefined).size).toBe(0);
  });
  it('off by default and on only by env, for every account', () => {
    expect(flagOn('heatmap', null, new Set())).toBe(false);
    expect(flagOn('heatmap', { plan: 'free' }, new Set())).toBe(false);
    expect(flagOn('heatmap', null, new Set(['heatmap']))).toBe(true);
    expect(flagOn('monitoring', null, new Set(['all']))).toBe(true);
    // Guard and comp accounts see the Launch Check app too.
    expect(flagOn('monitoring', { plan: 'guard' }, new Set())).toBe(false);
  });
});

describe('Launch Check step labels', () => {
  const base = { uid: 'u', appId: 'a', appName: 'Shop', appUrl: 'https://shop.example.com', backend: 'supabase' as const, connections: {}, ineligibleReason: null, checkedAt: null, consentId: 'c', tool: 'lovable', publicByChoice: {}, firstRunScanId: null, lastRunScanId: null, runs: 0, runsByDay: { date: '', count: 0 }, allClearAt: null };
  const paid = { status: 'active' as const, source: 'polar', purchasedAt: '2026-11-01T00:00:00Z', recheckUntil: '2026-12-01T00:00:00Z' };
  const run = (over: Partial<import('./launch').LaunchRun> = {}) => ({ scanId: 's', kind: 'first' as const, testedAt: '2026-11-02T00:00:00Z', tested: { database: true, code: true, outside: true }, proofs: [], issues: [], needsChoice: [], prompt: null, promptTool: null, promptHash: null, manualSteps: [], status: null, publicTables: [], ownerDismissed: [], allClear: false, ...over });
  it('walks the steps in order, in plain words', async () => {
    const { launchStep } = await import('./launch');
    expect(launchStep(null).label).toBe('Connect your app');
    expect(launchStep({ ...base, eligible: false, entitlement: null, lastRun: null }).label).toBe('Connect your app');
    expect(launchStep({ ...base, eligible: true, entitlement: null, lastRun: null }).label).toBe('Ready to start');
    expect(launchStep({ ...base, eligible: true, entitlement: paid, lastRun: null }).label).toBe('Ready to test');
    expect(launchStep({ ...base, eligible: true, entitlement: paid, lastRun: { scanId: 's', status: 'running', at: '' } }).label).toBe('Testing now');
    const done = { ...base, eligible: true, entitlement: paid, lastRun: { scanId: 's', status: 'done' as const, at: '' } };
    expect(launchStep(done, run({ needsChoice: ['orders'] })).label).toBe('One quick question');
    const proof = { key: 't', table: 'orders', kind: 'table' as const, sentence: '', count: 3, approximate: false, empty: false, personal: true, personalHints: [], publicByChoice: false };
    expect(launchStep(done, run({ proofs: [proof, { ...proof, publicByChoice: true }] })).label).toBe('1 problem found');
    expect(launchStep({ ...done, allClearAt: '2026-11-03T12:00:00Z' }).label).toMatch(/^All clear, tested on November 3, 2026$/);
    for (const l of ['Connect your app', 'Ready to start', 'One quick question']) expect(l).not.toMatch(/[—–]|secure|safe/i);
  });
});
