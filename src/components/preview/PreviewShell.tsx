'use client';

import { useState } from 'react';
import Logo from '@/components/ui/Logo';
import ActionButton from '@/components/ui/ActionButton';
import { GradeChip, Segmented } from '@/components/app/primitives';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { SUPPORT_MAILTO, LEGAL } from '@/content/site';
import { MY_APPS, REPOS } from './dummy';

/**
 * A copy of the real app Shell (sidebar, top bar, footer, Add an app modal) fed
 * with dummy data, so the preview looks exactly like the signed-in app. Only the
 * navigation targets differ.
 */

export type Nav = 'home' | 'apps' | 'purchases' | 'settings';

const ScanGlyph = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden><path d="M4 12a8 8 0 1 1 8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /><path d="M12 12l5-3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /><circle cx="12" cy="12" r="1.9" fill="currentColor" /></svg>
);

function NavIcon({ id }: { id: 'dashboard' | 'apps' | 'billing' | 'settings' }) {
  const p = { width: 17, height: 17, viewBox: '0 0 24 24', fill: 'none' } as const;
  switch (id) {
    case 'dashboard':
      return <svg {...p}><path d="M4 11.5 12 4l8 7.5M6 10v9h12v-9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
    case 'apps':
      return <svg {...p}><rect x="4" y="4" width="7" height="7" rx="1.6" stroke="currentColor" strokeWidth="1.6" /><rect x="13" y="4" width="7" height="7" rx="1.6" stroke="currentColor" strokeWidth="1.6" /><rect x="4" y="13" width="7" height="7" rx="1.6" stroke="currentColor" strokeWidth="1.6" /><rect x="13" y="13" width="7" height="7" rx="1.6" stroke="currentColor" strokeWidth="1.6" /></svg>;
    case 'billing':
      return <svg {...p}><rect x="3" y="6" width="18" height="12" rx="2.4" stroke="currentColor" strokeWidth="1.6" /><path d="M3 10h18" stroke="currentColor" strokeWidth="1.6" /></svg>;
    case 'settings':
      return <svg {...p}><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;
  }
}

function SideNavRow({ icon, label, active, count, onClick }: { icon: 'dashboard' | 'apps' | 'billing' | 'settings'; label: string; active: boolean; count?: number; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="vg-nav flex items-center gap-3 w-full rounded-[8px] px-[10px] py-[8px] text-left text-[14px] transition-colors cursor-pointer"
      style={{ background: active ? 'var(--color-bg-soft)' : undefined, color: active ? '#0A0A0A' : '#525252', fontWeight: active ? 600 : 500 }}
    >
      <NavIcon id={icon} />
      <span className="flex-1">{label}</span>
      {count != null && count > 0 && <span className="text-[12.5px] tnum" style={{ color: '#A3A3A3' }}>{count}</span>}
    </button>
  );
}

const DOT: Record<string, string> = { red: '#DC2626', amber: '#D97706', green: '#16A34A', gray: '#A3A3A3' };

export default function PreviewShell({
  crumb,
  active,
  onNav,
  onOpenApp,
  onRunFreeScan,
  onPickRepo,
  initialMethod = 'url',
  addOpen,
  setAddOpen,
  empty,
  children,
}: {
  crumb: string;
  active: Nav | null;
  onNav: (n: Nav) => void;
  onOpenApp: (name: string) => void;
  onRunFreeScan: () => void;
  /** A GitHub project was chosen in Add app: continue the Launch Check with it. */
  onPickRepo: (repo: string) => void;
  initialMethod?: 'url' | 'github';
  addOpen: boolean;
  setAddOpen: (open: boolean) => void;
  /** A brand new account: no apps in the sidebar yet. */
  empty: boolean;
  children: React.ReactNode;
}) {
  const [mobileNav, setMobileNav] = useState(false);
  const apps = empty ? [] : MY_APPS;
  const [method, setMethod] = useState<'url' | 'github'>(initialMethod);
  const [q, setQ] = useState('');
  const repos = REPOS.filter((r) => r.name.includes(q.trim().toLowerCase()));
  const [url, setUrl] = useState('');
  const go = (n: Nav) => { setMobileNav(false); onNav(n); };

  const sidebarBody = (
    <>
      <div className="px-[10px] pt-[3px] pb-4">
        <Logo size={24} />
      </div>

      <SideNavRow icon="dashboard" label="Launch Check" active={active === 'home'} onClick={() => go('home')} />
      <SideNavRow icon="apps" label="My apps" active={active === 'apps'} count={apps.length} onClick={() => go('apps')} />

      <div className="text-[13px] px-[10px] pt-[22px] pb-2" style={{ color: '#A3A3A3' }}>Your apps</div>
      <div className="flex flex-col gap-[1px]">
        {apps.map((a) => (
          <button
            key={a.name}
            onClick={() => { setMobileNav(false); onOpenApp(a.name); }}
            className="vg-nav flex items-center gap-[9px] w-full rounded-[8px] px-[10px] py-[7px] text-left text-[14px] cursor-pointer"
            style={{ color: '#525252', fontWeight: 500 }}
          >
            <GradeChip grade={a.grade} />
            <span className="flex-1 truncate">{a.name}</span>
            <span title={a.status} className="w-[7px] h-[7px] rounded-full shrink-0" style={{ background: DOT[a.tone] }} />
          </button>
        ))}
        <button onClick={() => setAddOpen(true)} className="vg-nav flex items-center gap-[9px] w-full rounded-[8px] px-[10px] py-[7px] text-left text-[14px] cursor-pointer" style={{ color: '#A3A3A3', fontWeight: 500 }}>
          <span className="w-[19px] text-center">＋</span> Add app
        </button>
      </div>

      <ActionButton onClick={() => setAddOpen(true)} icon={<ScanGlyph />} tooltip="Grade an app in ~60s" className="w-full mt-[18px]">
        New scan
      </ActionButton>

      <div className="text-[13px] px-[10px] pt-[20px] pb-2" style={{ color: '#A3A3A3' }}>Account</div>
      <SideNavRow icon="billing" label="Purchases" active={active === 'purchases'} onClick={() => go('purchases')} />
      <SideNavRow icon="settings" label="Settings" active={active === 'settings'} onClick={() => go('settings')} />

      <div className="mt-auto flex flex-col gap-[6px] pt-[18px]">
        <div className="flex items-center gap-[10px] px-[6px] py-[6px] min-w-0">
          <span className="w-8 h-8 rounded-full bg-ink flex items-center justify-center font-mono font-medium text-[11px] shrink-0" style={{ color: '#FFE24D' }}>YO</span>
          <span className="min-w-0">
            <span className="block text-[13px] font-medium text-ink truncate">you@example.com</span>
            <span className="block text-[11.5px] truncate" style={{ color: '#A3A3A3' }}>Your name</span>
          </span>
        </div>
        <button className="vg-nav flex items-center gap-3 w-full rounded-[8px] px-[10px] py-[8px] text-left text-[14px] cursor-pointer" style={{ color: '#737373', fontWeight: 500 }}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Log out
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-card flex">
      <aside className="hidden min-[900px]:flex flex-col gap-[1px] w-[266px] bg-white border-r border-border px-3 py-4 sticky top-0 h-screen overflow-y-auto">
        {sidebarBody}
      </aside>

      {mobileNav && (
        <div className="min-[900px]:hidden fixed inset-0 z-[200]">
          <div className="absolute inset-0" style={{ background: 'rgba(10,10,10,.4)' }} onClick={() => setMobileNav(false)} />
          <aside className="absolute inset-y-0 left-0 w-[266px] bg-white border-r border-border px-3 py-4 flex flex-col gap-[1px] overflow-y-auto vg-fade" style={{ boxShadow: 'var(--shadow-drawer)' }}>
            {sidebarBody}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-border flex items-center gap-[14px] px-[22px] py-3 min-h-[57px]">
          <button aria-label="Menu" onClick={() => setMobileNav((v) => !v)} className="shrink-0 cursor-pointer min-[900px]:hidden" style={{ color: '#A3A3A3' }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
          </button>
          <span className="text-[14px] shrink-0" style={{ color: '#A3A3A3' }}>
            Veilguard <span className="mx-1">/</span> <span className="text-ink font-medium">{crumb}</span>
          </span>
          <div className="ml-auto flex items-center shrink-0">
            <span className="hidden min-[560px]:inline text-[12.5px]" style={{ color: '#737373' }}>
              <span className="tnum font-medium text-ink">4</span> scans this month
            </span>
          </div>
        </header>

        <main className="flex-1 px-[18px] min-[900px]:px-[34px] pt-[26px] min-[900px]:pt-[44px] pb-[60px] min-[900px]:pb-[80px]">
          <div className="w-full">{children}</div>
        </main>

        <footer className="px-6 py-5 border-t border-border text-center text-[12.5px]" style={{ color: '#A3A3A3' }}>
          <a href={LEGAL.privacy} className="hover:text-muted">Privacy</a>
          <span className="mx-2" aria-hidden>·</span>
          <a href={LEGAL.terms} className="hover:text-muted">Terms</a>
          <span className="mx-2" aria-hidden>·</span>
          <a href={SUPPORT_MAILTO} className="hover:text-muted">Contact</a>
        </footer>
      </div>

      {addOpen && (
        <div onClick={() => setAddOpen(false)} className="fixed inset-0 z-[300] flex items-center justify-center p-6 vg-fade" style={{ background: 'rgba(10,10,10,.4)' }}>
          <div role="dialog" aria-label="Add an app" onClick={(e) => e.stopPropagation()} className="w-full max-w-[460px] bg-card rounded-[16px] p-[26px] vg-pop" style={{ boxShadow: 'var(--shadow-modal)' }}>
            <div className="flex items-start justify-between gap-3 mb-[6px]">
              <h2 className="font-medium text-[19px] tracking-[-0.02em] m-0">Add an app</h2>
              <button onClick={() => setAddOpen(false)} aria-label="Close" className="vg-press shrink-0 -mt-1 -mr-1 p-1 cursor-pointer" style={{ color: '#A3A3A3' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              </button>
            </div>
            <Segmented
              options={[{ id: 'url', label: 'Website link' }, { id: 'github', label: <><BrandLogo name="github" size={14} /> GitHub code</> }] as const}
              value={method}
              onChange={setMethod}
              className="w-full mb-[16px] [&>button]:flex-1 [&>button]:justify-center"
            />
            {method === 'url' ? (
              <>
                <p className="text-[14px] mb-[18px]" style={{ color: '#737373' }}>Paste your live link. We grade it in about 60 seconds, no install, no signup.</p>
                <div className="flex items-center gap-[9px] rounded-[10px] px-[14px] min-h-[48px]" style={{ background: '#F7F7F7' }}>
                  <span className="font-mono text-[14px]" style={{ color: '#A3A3A3' }}>https://</span>
                  <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="your-app.com" aria-label="App URL" autoFocus style={{ outline: 'none', background: 'transparent' }} className="flex-1 border-0 text-[15px] min-w-0" />
                </div>
                <ActionButton onClick={() => { setAddOpen(false); onRunFreeScan(); }} icon={<ScanGlyph />} tooltip="~60s · no signup" className="w-full mt-3 h-[46px]">Run free scan</ActionButton>
                <p className="text-[11px] font-medium tracking-[0.03em] text-center mt-3" style={{ color: '#A3A3A3' }}>EXTERNAL CHECKS ONLY · YOUR CODE STAYS YOURS</p>
              </>
            ) : (
              <>
                <p className="text-[14px] mb-[14px]" style={{ color: '#737373' }}>Pick the project on GitHub. We read your code to find what your app is built with and where the holes are.</p>
                <label className="flex items-center gap-[9px] bg-bg-soft border border-border rounded-[10px] px-[14px] mb-3 focus-within:border-ink transition-colors">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="text-tertiary"><circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.7" /><path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your projects…" aria-label="Search projects" className="flex-1 min-w-0 bg-transparent py-[11px] text-[15px] outline-none border-0" />
                </label>
                <div className="vg-surface overflow-hidden">
                  {repos.map((r, i) => (
                    <div key={r.name} className="vg-row flex items-center gap-3 px-[14px] py-[11px]" style={{ borderTop: i === 0 ? undefined : '1px solid var(--color-hairline)' }}>
                      <BrandLogo name="github" size={18} className="shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-[14.5px] truncate">{r.name}</div>
                        <div className="font-mono text-[12px] text-faint truncate">{r.note}</div>
                      </div>
                      <ActionButton onClick={() => { setAddOpen(false); onPickRepo(r.name); }} icon={<ScanGlyph />} className="shrink-0 h-9 px-4">Choose</ActionButton>
                    </div>
                  ))}
                  {repos.length === 0 && <div className="text-[14px] text-muted py-6 text-center">No projects match your search.</div>}
                </div>
                <p className="text-[11px] font-medium tracking-[0.03em] text-center mt-3" style={{ color: '#A3A3A3' }}>READ ONLY · WE NEVER CHANGE YOUR CODE</p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
