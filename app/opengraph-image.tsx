import { ImageResponse } from "next/og";

// The picture shown when an OpenIDF link is shared. Drawn once at build time, no request-time data.
// Flat, as docs/STYLE.md in Stormwatch asks: one accent, ruled lines, no gradients or shadows.
// A drawing, not data: bars are a made-up storm shape for decoration only.

export const alt = "OpenIDF: rainfall intensity-duration-frequency curves and design storms for Canada";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BG = "#0f161d";
const RULE = "#2a3541";
const TEXT = "#e7ecf2";
const MUTED = "#94a2b4";
const ACCENT = "#5aa9ff";

const BARS = [6, 9, 14, 22, 40, 78, 130, 60, 30, 18, 11, 8];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: BG, color: TEXT, padding: 64 }}>
        <div style={{ display: "flex", fontSize: 40, letterSpacing: -1 }}>OpenIDF</div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 40, fontSize: 64, lineHeight: 1.08, letterSpacing: -2, width: 900 }}>
          Official rainfall IDF curves, and the design storms built from them.
        </div>
        <div style={{ display: "flex", marginTop: 24, fontSize: 28, color: MUTED, width: 900 }}>
          ECCC stations and the 2025 Metro Vancouver zones, side by side. Open source.
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", marginTop: "auto", borderTop: `2px solid ${RULE}`, paddingTop: 24 }}>
          <div style={{ display: "flex", alignItems: "flex-end", height: 140 }}>
            {BARS.map((h, i) => (
              <div key={i} style={{ display: "flex", width: 22, height: h, background: ACCENT, marginRight: 8 }} />
            ))}
          </div>
          <div style={{ display: "flex", marginLeft: "auto", fontSize: 24, color: MUTED }}>Not a design value: check with a qualified professional</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
