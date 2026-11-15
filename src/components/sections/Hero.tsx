import ScanInput from '@/components/sections/ScanInput';
import ScanBackdrop from '@/components/sections/ScanBackdrop';
import KeyStream from '@/components/sections/KeyStream';

/** Hero: centered headline + scan box over the grid and the GradientASCII key field. */
export default function Hero() {
  return (
    <section id="top" className="relative w-screen ml-[calc(50%-50vw)] pt-[clamp(100px,12vw,150px)]">
      {/* Bleeds up behind the floating nav so the grid starts at the very top. */}
      <ScanBackdrop className="-top-[120px]" />
      <KeyStream />

      <div className="an-max relative z-10 flex flex-col items-center text-center px-5">
        <h1 className="hero-in max-w-[16ch] text-[clamp(38px,6vw,64px)] font-semibold tracking-[-0.03em] leading-[1.03] text-ink text-balance" style={{ animationDelay: '0s' }}>
          Before you launch, <span className="hero-mark">let us try to break in.</span>
        </h1>
        <p className="hero-in mt-5 max-w-[46ch] text-[clamp(16px,1.7vw,19px)] leading-[1.5] text-muted text-pretty" style={{ animationDelay: '.18s' }}>
          Start with a free scan of your app link. Then we try to read your database the way a stranger would, show you proof of what we reached, and give you one prompt that fixes it.
        </p>

        <div className="hero-in w-full flex justify-center" style={{ animationDelay: '.28s' }}>
          <ScanInput />
        </div>

        <p className="hero-in mt-5 text-[14px] text-muted" style={{ animationDelay: '.38s' }}>Join 200+ founders shipping safer apps with Veilguard</p>
      </div>

      <div className="pb-[clamp(110px,12vw,180px)]" />
    </section>
  );
}
