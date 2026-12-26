import { CURVES, START } from "./picture.ts";

export const DRAWING = {
  label: "Example rainfall curves with one point above them. Arrow keys move the point.",
  hint: "Drag the point. How rare is this address?",
};

const left = (x: number) => `${(x / 4.8).toFixed(2)}%`;
const top = (y: number) => `${(y / 1.68).toFixed(2)}%`;

/** The still picture, in the server's HTML: it shows without script. */
export function Picture() {
  return (
    <>
      <svg viewBox="0 0 480 168" preserveAspectRatio="none" aria-hidden>
        <path d="M40 10V146H460" fill="none" stroke="var(--border)" />
        {CURVES.map((y, i) => (
          <path key={y} d={`M40 ${y}L460 ${y + 58}`} fill="none" stroke={`var(--idf-${i})`} strokeWidth={1.5} />
        ))}
      </svg>
      <span style={{ left: "88%", top: top(75) }}>100 y</span>
      <span style={{ left: "10%", top: top(80) }}>2 y</span>
      <span style={{ left: left(40), bottom: 0 }}>5 min</span>
      <span style={{ left: left(START.x), bottom: 0, transform: "translateX(-50%)" }}>1 h</span>
      <span style={{ right: left(20), bottom: 0 }}>24 h</span>
      <span style={{ right: left(20), top: 0 }}>example curves</span>
      <i data-drop className="oe-drop" style={{ left: left(START.x), top: top(START.y), height: top(146 - START.y) }} />
      <i data-point className="oe-point" style={{ left: left(START.x), top: top(START.y) }} />
      <span data-mark className="oe-mark oe-flip" style={{ left: left(START.x), top: top(START.y) }}>
        <span className="oe-once">once in </span>
        <b data-rare>404 years</b>
      </span>
    </>
  );
}
