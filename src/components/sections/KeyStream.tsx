import GradientASCII from '@/components/ui/GradientASCII/GradientASCII';

/**
 * Full-bleed hero background built on React Bits' GradientASCII ("horizon"
 * shape) in Veilguard yellow on white: a glowing field of key and data
 * characters (hex, base64, `sk_`) that fades to white at the bottom, with the
 * hero text on top. The cursor scrambles the characters. Decorative only.
 */
const KEY_CHARS = ' .:01x_sk3a7f9e2c8b4d5ABCDEF#';

export default function KeyStream({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden className={`key-stream ${className}`}>
      <GradientASCII
        shape="horizon"
        colors={['#E8B800', '#FFFFFF', '#FFF3BF', '#FFD633']}
        characters={KEY_CHARS}
        cellSize={18}
        density={0.8}
        glyphOpacity={0.85}
        gradientOpacity={0.75}
        glow={0.15}
        flicker={0.25}
        flow={0.5}
        speed={0.8}
        grain={0.03}
        clickEffect="wave"
        lightMode
        fontFamily="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
      />
    </div>
  );
}
