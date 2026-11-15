import ScanInput from '@/components/sections/ScanInput';
import { PillLabel } from '@/components/sections/annot/kit';
import ScanBackdrop from '@/components/sections/ScanBackdrop';

/** Closing CTA: a rounded "get started" panel over the scanner backdrop, with the hero scan box. */
export default function FinalCta() {
  return (
    <section className="an-x an-sec">
      <div className="an-max">
        <div className="relative overflow-hidden rounded-[28px] border border-[#E8E7E3] bg-white py-16 sm:py-24 px-5 flex flex-col items-center text-center">
          <ScanBackdrop />
          <div className="relative z-10 flex flex-col items-center w-full">
            <PillLabel>Get started</PillLabel>
            <h2 className="mt-5 text-[clamp(30px,4vw,46px)] font-semibold tracking-[-0.02em] leading-[1.05] text-ink max-w-[16ch]">
              Before you launch, let us try to break in.
            </h2>
            <p className="mt-4 max-w-[46ch] text-[16px] leading-[1.55] text-muted text-pretty">
              Start with a free scan. It takes about 60 seconds and needs no signup.
            </p>
            <ScanInput />
          </div>
        </div>
      </div>
    </section>
  );
}
