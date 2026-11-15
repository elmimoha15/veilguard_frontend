import { Suspense } from 'react';
import type { Metadata } from 'next';
import LaunchScreen from '@/components/app/LaunchScreen';

export const metadata: Metadata = { title: 'Launch Check', robots: { index: false } };

export default function LaunchPage() {
  return (
    <Suspense fallback={<div className="vg-skel h-[420px]" />}>
      <LaunchScreen />
    </Suspense>
  );
}
