'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { fmtDay, type PublicVerification } from '@/lib/verification';

/** The slug from /verified/<slug> (production rewrite) or /verified?s=<slug> (local dev). */
function slugFromLocation(): string {
  const fromPath = window.location.pathname.replace(/\/+$/, '').split('/verified/')[1];
  return decodeURIComponent(fromPath || new URLSearchParams(window.location.search).get('s') || '');
}

/** Search engines may index this page only while it shows "verified". */
function setRobots(indexable: boolean) {
  let tag = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
  if (!tag) {
    tag = document.createElement('meta');
    tag.name = 'robots';
    document.head.appendChild(tag);
  }
  tag.content = indexable ? 'index, follow' : 'noindex, follow';
}

type State = { kind: 'loading' } | { kind: 'missing' } | { kind: 'error' } | { kind: 'ready'; v: PublicVerification };

const HEADLINE: Record<PublicVerification['status'], { title: string; color: string; bg: string }> = {
  verified: { title: 'Verified by Veilguard', color: '#15803D', bg: '#F0FDF4' },
  not_verified: { title: 'Not currently verified', color: '#525252', bg: '#F5F5F5' },
  expired: { title: 'Verification expired', color: '#B45309', bg: '#FFFBEB' },
};

export default function VerifiedPublic() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    const slug = slugFromLocation();
    let cancelled = false;
    // Until we know the status, keep it out of the index.
    setRobots(false);
    const load = slug
      ? api.publicVerification(slug)
      : Promise.resolve({ ok: false, status: 404, data: {} as PublicVerification });
    load.then((r) => {
      if (cancelled) return;
      if (r.ok) {
        setRobots(r.data.indexable === true);
        document.title = `${r.data.appName}: ${HEADLINE[r.data.status].title} | Veilguard`;
        setState({ kind: 'ready', v: r.data });
      } else {
        setState({ kind: r.status === 404 ? 'missing' : 'error' });
      }
    });
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="py-[120px] px-6 md:px-12 lg:px-16 max-w-3xl mx-auto min-h-screen">
      {state.kind === 'loading' && <div className="h-[220px] rounded-[14px] bg-[#F5F5F5] animate-pulse" />}
      {state.kind === 'missing' && <Notice title="We could not find this verification page" body="The link may be wrong, or the owner has turned the page off." />}
      {state.kind === 'error' && <Notice title="We could not load this page" body="Please try again in a moment." />}
      {state.kind === 'ready' && <Ready v={state.v} />}
    </div>
  );
}

function Ready({ v }: { v: PublicVerification }) {
  const h = HEADLINE[v.status];
  return (
    <>
      <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-[13px] font-medium" style={{ background: h.bg, color: h.color }}>
        {v.status === 'verified' && (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        )}
        {h.title}
      </span>
      <h1 className="text-3xl! sm:text-4xl! font-bold mt-5 mb-2 break-words">{v.appName}</h1>
      <p className="font-mono text-[14px] text-muted break-all">{v.displayName}</p>

      <div className="mt-8 rounded-[14px] border border-border p-6 space-y-2 text-[15px]">
        {v.status === 'verified' ? (
          <>
            <p className="text-ink font-medium">Tested by Veilguard on {fmtDay(v.testedAt)}.</p>
            {v.verifiedSince && <p className="text-muted">Verified continuously since {fmtDay(v.verifiedSince)}. Veilguard re-tests this app and updates this page automatically.</p>}
          </>
        ) : v.status === 'expired' ? (
          <p className="text-ink">This verification has expired because the app has not been re-tested recently.{v.testedAt ? ` It was last verified on ${fmtDay(v.testedAt)}.` : ''}</p>
        ) : (
          <p className="text-ink">This app is not currently verified by Veilguard.{v.testedAt ? ` It was last verified on ${fmtDay(v.testedAt)}.` : ''}</p>
        )}
      </div>

      {v.lenses.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg! font-bold text-ink mb-1">What we tested</h2>
          <p className="text-muted text-[15px] mb-4">
            {v.scope}.
            {v.outsideOnly && ' We tested the live app the way any visitor on the internet can reach it. We did not read its code or its database.'}
          </p>
          <ul className="space-y-2 text-[15px]">
            {v.checks.map((c) => (
              <li key={c} className="flex gap-3">
                <span aria-hidden className="mt-[9px] w-[5px] h-[5px] rounded-full bg-ink shrink-0" />
                <span className="text-ink">{c}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10 grid gap-6 sm:grid-cols-2 text-[15px]">
        <div>
          <h2 className="text-lg! font-bold text-ink mb-2">What this means</h2>
          <p className="text-muted leading-relaxed">
            On the date shown, an automated Veilguard test of this app found no serious problems in the checks listed above.
            Veilguard keeps re-testing it, and this page changes on its own if that stops being true.
          </p>
        </div>
        <div>
          <h2 className="text-lg! font-bold text-ink mb-2">What it does not mean</h2>
          <p className="text-muted leading-relaxed">
            It is not a guarantee that the app can never be attacked, and it is not an audit or a certification.
            It only covers the checks listed here, not things like how the company handles data internally.
          </p>
        </div>
      </section>

      <div className="mt-14 border-t border-border pt-8 text-[15px] text-muted">
        Built your app with AI? <Link href="/" className="text-ink underline underline-offset-2">Get it tested by Veilguard</Link>.
      </div>
    </>
  );
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-[14px] border border-border p-8">
      <h1 className="text-2xl! font-bold text-ink mb-2">{title}</h1>
      <p className="text-muted">{body}</p>
    </div>
  );
}
