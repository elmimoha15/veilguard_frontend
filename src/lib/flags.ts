/**
 * Feature flags for the Launch Check repositioning. Older product pieces are
 * hidden, not deleted: turn one back on for everyone with
 * NEXT_PUBLIC_FLAGS=heatmap,monitoring (or `all`). They are off for every account,
 * Guard and comp accounts included: the app is Launch Check first for everyone.
 */
export type Flag = 'dashboardCharts' | 'heatmap' | 'progressHero' | 'monitoring' | 'alertsInbox' | 'zipUpload' | 'guardPlan';

export function parseFlags(raw: string | undefined): Set<string> {
  return new Set((raw ?? '').split(',').map((s) => s.trim()).filter(Boolean));
}

const ENABLED = parseFlags(process.env.NEXT_PUBLIC_FLAGS);

/** True when the flag is turned on (for everyone) with NEXT_PUBLIC_FLAGS. */
export function flagOn(flag: Flag, _profile?: { plan?: string } | null, enabled: Set<string> = ENABLED): boolean {
  return enabled.has('all') || enabled.has(flag);
}
