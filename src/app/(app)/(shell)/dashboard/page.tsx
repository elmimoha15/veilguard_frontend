import type { Metadata } from 'next';
import DashboardScreen from '@/components/app/DashboardScreen';
import LaunchHomeScreen from '@/components/app/LaunchHomeScreen';
import { flagOn } from '@/lib/flags';

export const metadata: Metadata = { title: 'Launch Check', robots: { index: false } };

/** The Launch Check home; the old Overview only while its flags are turned on. */
export default function DashboardPage() {
  const oldOverview = flagOn('progressHero') || flagOn('dashboardCharts') || flagOn('heatmap');
  return oldOverview ? <DashboardScreen /> : <LaunchHomeScreen />;
}
