import type { Metadata } from 'next';
import Hero from '@/components/sections/Hero';
import LogoWall from '@/components/sections/LogoWall';
import ProductShowcase from '@/components/sections/ProductShowcase';
import Problem from '@/components/sections/Problem';
import BreachTypes from '@/components/sections/BreachTypes';
import ScanTypes from '@/components/sections/ScanTypes';
import Difference from '@/components/sections/Difference';
import RealBreaches from '@/components/sections/RealBreaches';
import Monitor from '@/components/sections/Monitor';
import Faq from '@/components/sections/Faq';
import LearnStrip from '@/components/sections/LearnStrip';
import Pricing from '@/components/sections/Pricing';
import FinalCta from '@/components/sections/FinalCta';
import GoogleOneTap from '@/components/auth/GoogleOneTap';
import Reveal from '@/components/ui/Reveal';
import CardSpotlight from '@/components/ui/CardSpotlight';
import { FAQS } from '@/content/landing';
import LaunchSteps from '@/components/sections/LaunchSteps';
import { flagOn } from '@/lib/flags';

export const metadata: Metadata = {
  title: { absolute: 'Veilguard: Before you launch, let us try to break in' },
  alternates: { canonical: '/' },
};

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQS.map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <GoogleOneTap />
      <CardSpotlight />
      {/* Scroll progress (CSS scroll-timeline; hidden where unsupported). */}
      <div aria-hidden className="scroll-progress" />
      <Hero />
      <Reveal><LogoWall /></Reveal>
      <Reveal><LaunchSteps /></Reveal>
      <Reveal><ProductShowcase /></Reveal>
      {flagOn('guardPlan') && <Reveal><ScanTypes /></Reveal>}
      <Reveal><Problem /></Reveal>
      <Reveal><BreachTypes /></Reveal>
      <Reveal><Difference /></Reveal>
      <Reveal><RealBreaches /></Reveal>
      {flagOn('monitoring') && <Reveal><Monitor /></Reveal>}
      <Reveal><Faq /></Reveal>
      <Reveal><LearnStrip /></Reveal>
      <Reveal><Pricing /></Reveal>
      <Reveal><FinalCta /></Reveal>
    </>
  );
}
