/**
 * Backdrop for the hero and the closing CTA: a masked graph-paper grid and a
 * slow yellow glow. Pure CSS (see `.sb-*` in globals.css). Decorative only.
 */
export default function ScanBackdrop({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden className={`sb ${className}`}>
      <div className="sb-glow sb-glow--a" />
      <div className="sb-grid" />
    </div>
  );
}
