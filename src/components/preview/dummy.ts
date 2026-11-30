import type { Grade } from '@/components/app/data';

/**
 * Fake data for the /preview flow. Nothing here comes from the backend: it only
 * exists so the new screens can be seen and adjusted before the real build.
 */

export type AppKind = 'supabase' | 'none';

export interface PreviewApp {
  name: string;
  url: string;
  /** Shown under the name in My apps: the live link, or the GitHub project. */
  sub: string;
  grade: Grade;
  status: string;
  tone: 'red' | 'amber' | 'green' | 'gray';
  critical: number;
  warnings: number;
  lastScan: string;
}

export const MY_APPS: PreviewApp[] = [
  { name: 'Bookly', url: 'bookly.app', sub: 'bookly.app', grade: 'D', status: '3 holes to fix', tone: 'red', critical: 3, warnings: 2, lastScan: '2h ago' },
  { name: 'Taskflow', url: 'taskflow.dev', sub: 'taskflow.dev', grade: 'B', status: 'Website checked', tone: 'gray', critical: 0, warnings: 2, lastScan: '1d ago' },
  { name: 'Petshop', url: 'petshop.store', sub: 'petshop.store', grade: 'A', status: 'All clear', tone: 'green', critical: 0, warnings: 0, lastScan: '40d ago' },
  { name: 'invoice-bot', url: '', sub: 'github.com/you/invoice-bot', grade: 'C', status: '1 hole to fix', tone: 'red', critical: 1, warnings: 3, lastScan: '6d ago' },
];

export const REPOS = [
  { name: 'bookly', note: 'Updated 2 hours ago' },
  { name: 'taskflow', note: 'Updated 3 days ago' },
  { name: 'old-portfolio', note: 'Updated 8 months ago' },
];

export function stackFor(kind: AppKind): string[] {
  return kind === 'supabase' ? ['Next.js', 'Supabase', 'Stripe', 'Vercel'] : ['Next.js', 'Vercel'];
}

/** The free website check steps, same as the real scanning screen. */
export const URL_STEPS = [
  'Checking HTTPS & headers',
  'Hunting exposed secrets',
  'Testing database rules',
  'Reviewing auth & webhooks',
  'Checking dependencies',
];

export const CHECK_STEPS = [
  'Reading your code',
  'Finding what your app is built with',
  'Looking for leaked keys',
  'Checking who can see what',
  'Testing your live site',
];

/** The free website check, as it is today: a grade and a list of issues. */
export const WEBSITE_ISSUES: { sev: 'CRITICAL' | 'WARNING'; title: string; why: string }[] = [
  { sev: 'CRITICAL', title: 'A private key is visible in your website code', why: 'Anyone who opens your site can copy it and use your paid services as you.' },
  { sev: 'WARNING', title: 'Your login page lets people guess passwords forever', why: 'Someone can keep trying passwords until one works.' },
  { sev: 'WARNING', title: 'Your site does not tell browsers to block risky tricks', why: 'A few simple browser settings stop common attacks.' },
];

export interface ReportItem { title: string; why: string; where: string }

export const HOLES: ReportItem[] = [
  { title: 'Anyone can read every booking in your app', why: 'A stranger can see names, emails and phone numbers of all your customers.', where: 'Your database rules for bookings' },
  { title: 'Your Stripe secret key is inside your code', why: 'Whoever finds it can refund payments or create charges as you.', where: 'lib/stripe.ts, line 4' },
  { title: 'Any logged in user can open other people’s bookings', why: 'Changing one number in the link shows someone else’s booking.', where: 'app/bookings/[id]/page.tsx' },
];

export const WARNINGS: ReportItem[] = [
  { title: 'Passwords can be guessed without limit', why: 'Add a short wait after a few wrong tries.', where: 'Your login page' },
  { title: 'Two packages your app uses have known problems', why: 'Updating them takes one command.', where: 'package.json' },
];

export const TO_CHECK: ReportItem[] = [
  { title: 'Make sure test payments are turned off before launch', why: 'Your code still points at Stripe test mode in one place.', where: 'lib/stripe.ts' },
];

/** Added to "Check yourself" when the owner skips the database connection. */
export const SKIPPED_DB: ReportItem = {
  title: 'We could not test your database',
  why: 'You skipped connecting Supabase, so we could not see if strangers can read your data. Connect it any time to check.',
  where: 'Supabase',
};

export const DID_WELL = [
  'Your passwords are handled by Supabase, not stored by you',
  'No private keys were found in your git history',
  'Your website uses HTTPS everywhere',
  'Sign up asks people to confirm their email',
  'Your admin pages need a login',
];

export const FIX_PROMPT = `Fix these problems in my app before launch. Change as little as possible and keep everything else working.

1. Bookings can be read by anyone. Add a database rule so each user can only read their own bookings.
2. The Stripe secret key is in lib/stripe.ts. Move it to an environment variable and remove it from the code.
3. Any logged in user can open other bookings. Check that the booking belongs to the user before showing it.
4. Add a short wait after 5 wrong password tries.
5. Update the two packages with known problems.`;

/* ---- Launch Check page: progress, activity and recent scans ---- */

export interface ProgressPoint { date: string; score: number; grade: Grade; holes: number; label: string }

/** One point per check: the first Launch Check, then each "Check my fix". */
export const PROGRESS: Record<string, ProgressPoint[]> = {
  Bookly: [
    { date: 'Nov 3', score: 28, grade: 'F', holes: 8, label: 'First Launch Check' },
    { date: 'Nov 6', score: 44, grade: 'D', holes: 6, label: 'Check my fix' },
    { date: 'Nov 10', score: 52, grade: 'D', holes: 5, label: 'Check my fix' },
    { date: 'Nov 14', score: 66, grade: 'C', holes: 3, label: 'Check my fix' },
    { date: 'Nov 19', score: 79, grade: 'B', holes: 2, label: 'Check my fix' },
    { date: 'Nov 24', score: 84, grade: 'B', holes: 1, label: 'Check my fix' },
  ],
  Petshop: [
    { date: 'Oct 2', score: 61, grade: 'C', holes: 4, label: 'First Launch Check' },
    { date: 'Oct 8', score: 81, grade: 'B', holes: 1, label: 'Check my fix' },
    { date: 'Oct 15', score: 95, grade: 'A', holes: 0, label: 'Check my fix' },
  ],
};

/** Scans per day for the last 16 weeks, oldest first, each week Monday to Sunday. */
export const ACTIVITY = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 1, 2, 0, 0, 0, 1, 3, 0, 1, 0, 0, 0, 0, 0, 3, 3, 1, 0, 0, 1, 0, 2, 0, 0, 0, 2, 1, 0, 3, 0, 0, 0, 0, 0, 3, 0, 2, 0, 0];

export const RECENT_SCANS: { app: string; grade: Grade; kind: string; when: string }[] = [
  { app: 'Bookly', grade: 'B', kind: 'Check my fix', when: '2 hours ago' },
  { app: 'Taskflow', grade: 'B', kind: 'Website scan', when: 'yesterday' },
  { app: 'Bookly', grade: 'B', kind: 'Check my fix', when: '5 days ago' },
  { app: 'Bookly', grade: 'C', kind: 'Check my fix', when: '10 days ago' },
  { app: 'Bookly', grade: 'F', kind: 'Launch Check', when: 'November 3' },
];
