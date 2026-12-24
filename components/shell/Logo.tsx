// The OpenIDF mark: two IDF curves on the same accent tile Stormwatch uses, drawn inline so it
// follows the theme (accent tile, strokes in the page background colour).

export function LogoMark({ size = 26, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden focusable="false" className={`shrink-0 text-accent ${className}`}>
      <rect width="64" height="64" rx="17" fill="currentColor" />
      <g fill="none" strokeWidth="4.5" strokeLinecap="round" style={{ stroke: "var(--bg)" }}>
        <path d="M12 18C20 40 34 48 52 50" />
        <path d="M12 30C20 44 34 50 52 52" opacity="0.55" />
      </g>
    </svg>
  );
}
