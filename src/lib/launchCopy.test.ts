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
  it('off by default, on by env, on for Guard accounts', () => {
    expect(flagOn('heatmap', null, new Set())).toBe(false);
    expect(flagOn('heatmap', { plan: 'free' }, new Set())).toBe(false);
    expect(flagOn('heatmap', null, new Set(['heatmap']))).toBe(true);
    expect(flagOn('monitoring', null, new Set(['all']))).toBe(true);
    expect(flagOn('monitoring', { plan: 'guard' }, new Set())).toBe(true);
  });
});
