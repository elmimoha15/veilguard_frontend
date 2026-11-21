'use client';

/**
 * The Launch Check offer, right under a free scan result. It says what we saw
 * behind the app (Supabase, Firebase, or no database) and what the owner will
 * connect, in plain words, so nobody has to work out the next step.
 */
export type SeenBackend = 'supabase' | 'firebase' | 'none';

export function seenBackend(stack?: { supabase?: boolean; firebase?: boolean }): SeenBackend {
  return stack?.supabase ? 'supabase' : stack?.firebase ? 'firebase' : 'none';
}

const TOOL_NAMES: Record<string, string> = {
  lovable: 'Lovable', bolt: 'Bolt', cursor: 'Cursor', replit: 'Replit', v0: 'v0', 'claude-code': 'Claude Code', windsurf: 'Windsurf',
};

/** "Built with Lovable", from the onboarding answer, when there is exactly one. */
export function toolFrom(builtWith?: string[]): string | null {
  if (!builtWith || builtWith.length !== 1) return null;
  const k = builtWith[0]!.toLowerCase().replace(/\s+/g, '-');
  return TOOL_NAMES[k] ?? null;
}

export function offerCopy(backend: SeenBackend, problems: number, tool: string | null) {
  const found = problems > 0
    ? `We found ${problems} problem${problems === 1 ? '' : 's'} from the outside.`
    : 'Nothing serious showed up from the outside.';
  const built = tool ? `, built with ${tool}` : '';
  switch (backend) {
    case 'supabase':
      return {
        seen: `Your app keeps its data in Supabase${built}.`,
        what: `${found} Now let us try to break in for real: we try to read your database the way a stranger would, and we check your code and your live site.`,
        connect: 'You connect Supabase with one click. If your app is on Lovable Cloud, you connect its GitHub code instead. We only read, never change anything.',
      };
    case 'firebase':
      return {
        seen: `Your app keeps its data in Firebase${built}.`,
        what: `${found} Now let us try to break in for real: we try to read your database the way a stranger would, and we check your code and your live site.`,
        connect: 'You connect the GitHub code for this app with one click. We only read, never change anything.',
      };
    default:
      return {
        seen: `We could not see a database behind your app${built}.`,
        what: `${found} Now let us look deeper: we check your code for leaked keys and missing login checks, and we check your live site for files that should never be public.`,
        connect: 'You connect the GitHub code for this app with one click. We only read, never change anything.',
      };
  }
}

export default function LaunchOfferCard({
  backend,
  problems,
  tool,
  onStart,
  busy,
}: {
  backend: SeenBackend;
  problems: number;
  tool: string | null;
  onStart: () => void;
  busy?: boolean;
}) {
  const c = offerCopy(backend, problems, tool);
  return (
    <div className="mt-6 w-full rounded-[16px] border border-border bg-card px-6 py-6 text-left">
      <div className="kicker">Launch Check</div>
      <h2 className="text-[20px] font-semibold tracking-[-0.02em] mt-2">Before you launch, let us try to break in</h2>
      <p className="text-[14.5px] text-ink mt-3 font-medium">{c.seen}</p>
      <p className="text-[14px] text-muted mt-2 leading-[1.6] max-w-[62ch]">{c.what}</p>
      <p className="text-[14px] text-muted mt-2 leading-[1.6] max-w-[62ch]">
        Then you get one prompt to paste into your AI tool that fixes everything, and you can check your fix as often as you need for 30 days.
      </p>
      <p className="text-[13.5px] mt-3 leading-[1.6] max-w-[62ch]" style={{ color: '#525252' }}>{c.connect}</p>
      <div className="mt-5 flex items-center gap-4 flex-wrap">
        <button
          onClick={onStart}
          disabled={busy}
          className="vg-press cursor-pointer inline-flex items-center justify-center bg-ink text-white font-medium text-[15px] rounded-[12px] px-6 h-[48px] disabled:opacity-60"
        >
          {busy ? 'Opening…' : 'Start my Launch Check, $39'}
        </button>
        <span className="text-[13px] text-faint">One time for this app. No subscription.</span>
      </div>
    </div>
  );
}
