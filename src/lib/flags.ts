/**
 * Feature flags for the Launch Check repositioning. Older product pieces are
 * hidden, not deleted: turn one back on for everyone with
 * NEXT_PUBLIC_FLAGS=heatmap,monitoring (or `all`). Accounts that already pay for
 * Guard keep seeing them, so existing subscribers lose nothing.
 */
export type Flag = 'dashboardCharts' | 'heatmap' | 'progressHero' | 'monitoring' | 'alertsInbox' | 'zipUpload' | 'guardPlan';

export function parseFlags(raw: string | undefined): Set<string> {
  return new Set((raw ?? '').split(',').map((s) => s.trim()).filter(Boolean));
}

const ENABLED = parseFlags(process.env.NEXT_PUBLIC_FLAGS);

/** True when the flag is on for everyone, or the account is on the Guard plan. */
export function flagOn(flag: Flag, profile?: { plan?: string } | null, enabled: Set<string> = ENABLED): boolean {
  return enabled.has('all') || enabled.has(flag) || profile?.plan === 'guard';
}
