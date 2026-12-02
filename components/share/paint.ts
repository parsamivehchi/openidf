// Ported from Stormwatch components/share/paint.ts (commit 090df7b, parsamivehchi/stormwatch), unchanged.
// Share pictures in the browser: paints a Scene (lib/share/scene.ts) on a canvas and makes the PNG.
// Text is measured with the real canvas, so the layout the scene was built with matches what is drawn.
import type { Measure, Pt, Scene } from "@/lib/share/types";

export interface Fonts {
  sans: string;
  mono: string;
}

const FALLBACK_SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const FALLBACK_MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

/** The page's own faces (Geist), read from the CSS variables the layout sets. Waits for them to load. */
export async function pageFonts(): Promise<Fonts> {
  const cs = getComputedStyle(document.documentElement);
  const sans = cs.getPropertyValue("--font-geist-sans").trim();
  const mono = cs.getPropertyValue("--font-geist-mono").trim();
  const fonts: Fonts = { sans: sans ? `${sans}, ${FALLBACK_SANS}` : FALLBACK_SANS, mono: mono ? `${mono}, ${FALLBACK_MONO}` : FALLBACK_MONO };
  try {
    await Promise.all([document.fonts.load(`600 16px ${fonts.sans}`), document.fonts.load(`400 16px ${fonts.sans}`), document.fonts.load(`400 16px ${fonts.mono}`), document.fonts.load(`600 16px ${fonts.mono}`)]);
  } catch {
    // fall back to whatever is loaded
  }
  return fonts;
}

export function canvasMeasure(fonts: Fonts): Measure {
  const ctx = document.createElement("canvas").getContext("2d");
  return (s, size, weight, mono) => {
    if (!ctx) return s.length * size * 0.56;
    ctx.font = `${weight} ${size}px ${mono ? fonts.mono : fonts.sans}`;
    return ctx.measureText(s).width;
  };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function ringPath(ctx: CanvasRenderingContext2D, ring: Pt[], close: boolean): void {
  ring.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  if (close) ctx.closePath();
}

export function paintScene(canvas: HTMLCanvasElement, scene: Scene, fonts: Fonts, scale = 1): void {
  canvas.width = Math.round(scene.w * scale);
  canvas.height = Math.round(scene.h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot draw the picture.");
  ctx.scale(scale, scale);
  ctx.fillStyle = scene.bg;
  ctx.fillRect(0, 0, scene.w, scene.h);
  ctx.textBaseline = "alphabetic";
  ctx.lineJoin = "round";
  for (const p of scene.prims) {
    ctx.save();
    ctx.globalAlpha = p.alpha ?? 1;
    ctx.setLineDash("dash" in p && p.dash ? p.dash : []);
    switch (p.t) {
      case "rect":
        if (p.r) roundRect(ctx, p.x, p.y, p.w, p.h, p.r);
        else {
          ctx.beginPath();
          ctx.rect(p.x, p.y, p.w, p.h);
        }
        if (p.fill) {
          ctx.fillStyle = p.fill;
          ctx.fill();
        }
        if (p.stroke) {
          ctx.strokeStyle = p.stroke;
          ctx.lineWidth = p.sw ?? 1;
          ctx.stroke();
        }
        break;
      case "line":
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.sw;
        ctx.beginPath();
        ctx.moveTo(p.x1, p.y1);
        ctx.lineTo(p.x2, p.y2);
        ctx.stroke();
        break;
      case "path":
        ctx.beginPath();
        for (const ring of p.rings) ringPath(ctx, ring, p.close);
        if (p.fill) {
          ctx.fillStyle = p.fill;
          ctx.fill("evenodd");
        }
        if (p.stroke) {
          ctx.strokeStyle = p.stroke;
          ctx.lineWidth = p.sw ?? 1;
          ctx.stroke();
        }
        break;
      case "circle":
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        if (p.fill) {
          ctx.fillStyle = p.fill;
          ctx.fill();
        }
        if (p.stroke) {
          ctx.strokeStyle = p.stroke;
          ctx.lineWidth = p.sw ?? 1;
          ctx.stroke();
        }
        break;
      case "text":
        ctx.font = `${p.weight} ${p.size}px ${p.mono ? fonts.mono : fonts.sans}`;
        ctx.fillStyle = p.color;
        ctx.textAlign = p.align === "r" ? "right" : p.align === "c" ? "center" : "left";
        ctx.fillText(p.s, p.x, p.y);
        break;
    }
    ctx.restore();
  }
}

export async function scenePng(scene: Scene, fonts: Fonts): Promise<Blob> {
  const canvas = document.createElement("canvas");
  paintScene(canvas, scene, fonts, 1);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The picture could not be made.");
  return blob;
}
