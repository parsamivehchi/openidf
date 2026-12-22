// Ported from Stormwatch lib/share/og.tsx (commit 090df7b, parsamivehchi/stormwatch).
// Share pictures on the server: the same Scene, drawn with next/og for link previews.
// Shapes become one SVG; text becomes absolutely placed lines (next/og draws text from HTML, not SVG).
import { ImageResponse } from "next/og";
import type { ReactElement } from "react";
import type { BentoSpec, Prim, Scene, ThemeId } from "./types.ts";
import { FORMATS } from "./types.ts";
import { buildScene, geistMeasure } from "./scene.ts";

function pathD(rings: [number, number][][], close: boolean): string {
  return rings
    .map((r) => r.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("") + (close ? "Z" : ""))
    .join("");
}

function shape(p: Prim, i: number): ReactElement | null {
  const common = { key: i, opacity: "alpha" in p && p.alpha !== undefined ? p.alpha : 1 };
  switch (p.t) {
    case "rect":
      return <rect {...common} x={p.x} y={p.y} width={p.w} height={p.h} rx={p.r ?? 0} fill={p.fill ?? "none"} stroke={p.stroke ?? "none"} strokeWidth={p.sw ?? 1} />;
    case "line":
      return <line {...common} x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} stroke={p.color} strokeWidth={p.sw} strokeDasharray={p.dash?.join(" ")} />;
    case "path":
      return <path {...common} d={pathD(p.rings, p.close)} fill={p.fill ?? "none"} fillRule="evenodd" stroke={p.stroke ?? "none"} strokeWidth={p.sw ?? 1} strokeLinejoin="round" strokeDasharray={p.dash?.join(" ")} />;
    case "circle":
      return <circle {...common} cx={p.x} cy={p.y} r={p.r} fill={p.fill ?? "none"} stroke={p.stroke ?? "none"} strokeWidth={p.sw ?? 1} />;
    default:
      return null;
  }
}

export function sceneElement(scene: Scene): ReactElement {
  return (
    <div style={{ display: "flex", position: "relative", width: scene.w, height: scene.h, background: scene.bg }}>
      <svg width={scene.w} height={scene.h} viewBox={`0 0 ${scene.w} ${scene.h}`} style={{ position: "absolute", left: 0, top: 0 }}>
        {scene.prims.map((p, i) => shape(p, i))}
      </svg>
      {scene.prims.map((p, i) => {
        if (p.t !== "text") return null;
        const top = p.y - p.size * 0.82;
        const box = { position: "absolute" as const, top, fontSize: p.size, lineHeight: 1, color: p.color, fontWeight: p.weight, whiteSpace: "nowrap" as const, opacity: p.alpha ?? 1, display: "flex" as const };
        const pos = p.align === "r" ? { right: scene.w - p.x } : p.align === "c" ? { left: p.x - 400, width: 800, justifyContent: "center" as const } : { left: p.x };
        return (
          <div key={`t${i}`} style={{ ...box, ...pos }}>
            {/* One unbroken run: with plain spaces each word is placed on its own and the gaps come out uneven. */}
            {p.s.replace(/ /g, "\u00a0")}
          </div>
        );
      })}
    </div>
  );
}

/** A link preview picture for a spec: 1200 by 630, one fixed theme. */
export function previewImage(spec: BentoSpec, theme: ThemeId = "dark"): ImageResponse {
  const scene = buildScene(spec, { format: "og", theme, measure: geistMeasure });
  return new ImageResponse(sceneElement(scene), { width: FORMATS.og.w, height: FORMATS.og.h });
}
