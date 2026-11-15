import type { Metadata } from 'next';
import VerifiedPublic from '@/components/content/VerifiedPublic';

/**
 * Public verification page for one app: /verified/<slug>. The site is a static
 * export, so this one page serves every slug (Firebase Hosting rewrites
 * /verified/** here) and loads the app's public data from the API.
 *
 * Indexing: the static HTML stays indexable so search engines render it; the
 * client adds `noindex` for every state except "verified".
 */
export const metadata: Metadata = {
  title: 'Veilguard Verified',
  description: 'Public verification page: what Veilguard tested for this app, and when.',
  alternates: { canonical: '/verified' },
};

export default function VerifiedPage() {
  return <VerifiedPublic />;
}
