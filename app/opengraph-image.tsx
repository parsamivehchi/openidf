import { ImageResponse } from "next/og";
import { homePicture } from "@/lib/home/curves";
import { BRAND, CARD, CHIPS, PREVIEW, SUB, TITLE, cardInner } from "@/lib/home/preview";
import { PALETTES } from "@/lib/share/scene";

// The picture shown when an OpenIDF link is shared. Drawn once at build time, no request-time data.
// The same layout as Stormwatch's, so the two apps read as a pair. The curves are a real station's
// published values. Every text line is placed on its own row and nothing may shrink (flexShrink 0).

export const alt = "OpenIDF: rainfall intensity-duration-frequency curves and design storms for Canada";
export const size = { width: PREVIEW.w, height: PREVIEW.h };
export const contentType = "image/png";

const P = PALETTES.dark;
const BG = P.bg;
const PANEL = "#121a23";
const BORDER = "#27323f";
/** One unbroken run: with plain spaces the renderer places each word on its own and the gaps come out uneven. */
const run = (s: string) => s.replace(/ /g, "\u00a0");
const DOTS = [P.accent, "#45cfc0", P.ref, "#a996ff"];

export default function OpengraphImage() {
  const w = cardInner();
  const pic = homePicture(w, 288, { l: 26, r: 50, t: 8, b: 8 });
  const foot = [`${pic.station}, ECCC v${pic.version}.`, "Not a design value: check with a", "qualified professional."];
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: BG,
          backgroundImage: "radial-gradient(circle at 0% 0%, rgba(90,169,255,0.22), rgba(11,16,22,0) 55%), radial-gradient(circle at 100% 100%, rgba(0,154,155,0.20), rgba(11,16,22,0) 50%)",
          color: P.ink,
          padding: PREVIEW.pad,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: PREVIEW.left, flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", height: BRAND.h, flexShrink: 0 }}>
            <svg width={BRAND.icon} height={BRAND.icon} viewBox="0 0 64 64">
              <rect width="64" height="64" rx="16" fill={P.accent} />
              <path d="M12 18C20 40 34 48 52 50" fill="none" stroke={BG} strokeWidth="4.5" strokeLinecap="round" />
              <path d="M12 30C20 44 34 50 52 52" fill="none" stroke={BG} strokeOpacity="0.55" strokeWidth="4.5" strokeLinecap="round" />
            </svg>
            <div style={{ display: "flex", flexDirection: "column", marginLeft: 18 }}>
              <div style={{ display: "flex", fontSize: BRAND.nameSize, lineHeight: 1.05, letterSpacing: -1 }}>{BRAND.name}</div>
              <div style={{ display: "flex", fontSize: BRAND.subSize, lineHeight: 1.1, color: P.muted }}>{run(BRAND.sub)}</div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", flexShrink: 0 }}>
            {TITLE.lines.map((l) => (
              <div key={l} style={{ display: "flex", height: TITLE.lead, flexShrink: 0, alignItems: "center", fontSize: TITLE.size, lineHeight: 1, letterSpacing: TITLE.tracking, whiteSpace: "nowrap" }}>
                {run(l)}
              </div>
            ))}
            {SUB.lines.map((l, i) => (
              <div key={l} style={{ display: "flex", height: SUB.lead, marginTop: i === 0 ? SUB.above : 0, flexShrink: 0, alignItems: "center", fontSize: SUB.size, lineHeight: 1, color: P.muted, whiteSpace: "nowrap" }}>
                {run(l)}
              </div>
            ))}
          </div>

          <div style={{ display: "flex", flexShrink: 0 }}>
            {CHIPS.labels.map((label, i) => (
              <div
                key={label}
                style={{ display: "flex", alignItems: "center", height: CHIPS.h, flexShrink: 0, marginRight: i < CHIPS.labels.length - 1 ? CHIPS.gap : 0, padding: `0 ${CHIPS.padX}px`, border: `1px solid ${BORDER}`, borderRadius: 999, background: PANEL, fontSize: CHIPS.size, lineHeight: 1, whiteSpace: "nowrap" }}
              >
                <div style={{ display: "flex", width: CHIPS.dot, height: CHIPS.dot, marginRight: CHIPS.dotGap, borderRadius: 999, background: DOTS[i] }} />
                {label}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", marginLeft: PREVIEW.gap, flex: 1, border: `1px solid ${BORDER}`, borderRadius: 24, background: "rgba(18,26,35,0.82)", padding: CARD.pad }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexShrink: 0, fontSize: CARD.size, lineHeight: 1, color: P.muted }}>
            <span>{run("RAIN, MM/H")}</span>
            <span>{run("2 TO 200 YEARS")}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", flexShrink: 0 }}>
            <div style={{ display: "flex", position: "relative", width: w, height: pic.h }}>
              <svg width={w} height={pic.h} viewBox={`0 0 ${w} ${pic.h}`} style={{ position: "absolute", left: 0, top: 0 }}>
                {pic.guides.map((g) => (
                  <line key={g.label} x1="26" x2={w - 50} y1={g.y} y2={g.y} stroke={BORDER} strokeWidth="1.5" strokeDasharray="3 7" />
                ))}
                {pic.curves.map((c, i) => (
                  <path key={c.years} d={c.d} fill="none" stroke={P.curve[i]} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
                ))}
              </svg>
              {pic.guides.map((g) => (
                <div key={g.label} style={{ position: "absolute", display: "flex", left: 0, top: g.y - 8, fontSize: 16, lineHeight: 1, color: P.muted }}>
                  {g.label}
                </div>
              ))}
              {[pic.curves[0], pic.curves[pic.curves.length - 1]].map((c, i) => (
                <div key={c.years} style={{ position: "absolute", display: "flex", left: w - 44, top: c.points[c.points.length - 1][1] - 8, fontSize: 16, lineHeight: 1, color: P.curve[i === 0 ? 0 : 6] }}>
                  {run(`${c.years} y`)}
                </div>
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, paddingLeft: 26, paddingRight: 50, fontSize: 16, lineHeight: 1, color: P.muted }}>
              <span>{run("5 min")}</span>
              <span>{run("24 h")}</span>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", flexShrink: 0 }}>
            {foot.map((l) => (
              <div key={l} style={{ display: "flex", height: CARD.footLead, alignItems: "center", fontSize: CARD.foot, lineHeight: 1, color: P.muted, whiteSpace: "nowrap" }}>
                {run(l)}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
