import { CenterHead } from '@/components/sections/annot/kit';

/** How a Launch Check works, in three plain steps. Only what runs today is described. */
const STEPS = [
  {
    n: '01',
    title: 'Scan free',
    body: 'Paste your app link. In about 60 seconds you see your grade and the worst problem we found. No signup.',
  },
  {
    n: '02',
    title: 'We try to break in',
    body: 'Connect your app with one click. We try to read your database the way a stranger on the internet would, and show you proof, like how many records anyone could read. We only read; we never change anything.',
  },
  {
    n: '03',
    title: 'Paste one prompt and check',
    body: 'You get one prompt for your AI tool that fixes everything we found. Publish, press Check my fix, and when every attempt fails you get a launch report.',
  },
];

export default function LaunchSteps() {
  return (
    <section id="how" className="an-x an-sec">
      <div className="an-max">
        <CenterHead eyebrow="How it works" title="Before you launch, let us try to break in." />
        <div className="mt-12 grid gap-8 sm:grid-cols-3 max-w-[980px] mx-auto">
          {STEPS.map((s) => (
            <div key={s.n} className="border-t border-[#E8E7E3] pt-5">
              <div className="font-mono text-[12px] text-faint">{s.n}</div>
              <h3 className="mt-2 text-[19px] font-semibold text-ink">{s.title}</h3>
              <p className="mt-2 text-[14.5px] leading-[1.6] text-muted">{s.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
