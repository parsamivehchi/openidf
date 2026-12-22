// Share pictures: turns a BentoSpec into a flat list of drawing primitives (rectangles, lines,
// paths, circles, text). The same list is painted on a canvas in the browser and drawn as a link
// preview on the server, so the two always agree. Pure: text width comes in through `measure`.
//
// Ported from Stormwatch lib/share/scene.ts (commit 090df7b, parsamivehchi/stormwatch). Changes: the
// OpenIDF brand, the tiles OpenIDF needs (curves, hyeto), and a footer that always prints the source,
// the data version, the disclaimer sentence in full and the whole page address, wrapped and never cut.
import { FORMATS, type BentoSpec, type CurvesTile, type FormatId, type HyetoTile, type Measure, type Prim, type Pt, type Scene, type ThemeId, type Tile } from "./types.ts";
import { displayUrl, ellipsize, wrapText } from "./format.ts";
import { packTiles, placeRects, tilesFor, type Rect } from "./layout.ts";
import { durationLabel } from "../compare.ts";
import { NOT_DESIGN_VALUE } from "../suite.ts";
import { GEIST_KERNING, GEIST_WIDTHS } from "./geist-widths.ts";

export interface Palette {
  bg: string;
  panel: string;
  /** The tile fill (translucent, as on Stormwatch's cards). */
  tile: string;
  panel2: string;
  border: string;
  ink: string;
  muted: string;
  accent: string;
  warn: string;
  /** Reference colour (the GHD line beside ECCC), the page's --earth. */
  ref: string;
  /** The seven return-period colours of the page's chart, --oi-s1 to --oi-s7. */
  curve: string[];
}

/** sRGB mix of two #rrggbb colours: `pct` percent of a, the rest of b (CSS color-mix in srgb). */
export function mix(a: string, pct: number, b: string): string {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const c = (i: number) => Math.round((p(a, i) * pct + p(b, i) * (100 - pct)) / 100);
  return `#${[0, 1, 2].map((i) => c(i).toString(16).padStart(2, "0")).join("")}`;
}

function palette(base: Omit<Palette, "curve">, text: string): Palette {
  // Same recipe as --oi-s1 to --oi-s7 in app/openidf.css.
  const curve = [mix(base.accent, 55, base.panel), mix(base.accent, 75, base.panel), base.accent, mix(base.accent, 75, text), mix(base.accent, 52, text), mix(base.accent, 30, text), mix(base.accent, 12, text)];
  return { ...base, curve };
}

// The same ground, tile, ink and accent as Stormwatch's cards (lib/share/scene.ts there), so the two sites' pictures read as one family.
export const PALETTES: Record<ThemeId, Palette> = {
  light: palette({ bg: "#edf1f6", panel: "#ffffff", tile: "rgba(255,255,255,0.70)", panel2: "rgba(19,27,38,0.08)", border: "rgba(19,27,38,0.07)", ink: "#131b26", muted: "#566375", accent: "#0b6bcb", warn: "#9c5c00", ref: "#85795f" }, "#131b26"),
  dark: palette({ bg: "#0b1016", panel: "#182432", tile: "rgba(24,36,50,0.82)", panel2: "rgba(255,255,255,0.09)", border: "rgba(255,255,255,0.07)", ink: "#e7ecf2", muted: "#95a3b5", accent: "#5aa9ff", warn: "#f2ae45", ref: "#a89d86" }, "#e7ecf2"),
};

export interface SceneOptions {
  format: FormatId;
  theme: ThemeId;
  measure: Measure;
}

/** A rough text width for a check that has no canvas and no font. Not for drawing: link previews use geistMeasure. */
export const estimateMeasure: Measure = (s, size, _weight, mono) => s.length * size * (mono ? 0.62 : 0.54);

/**
 * The text width of a link preview. The server draws every face, the mono ones included, in Geist Regular,
 * so this adds up that font's own character widths and the kerning inside numbers. A character outside the table counts as a wide one.
 */
export const geistMeasure: Measure = (s, size) => {
  let w = 0;
  let before = "";
  for (const c of s) {
    w += (GEIST_WIDTHS[c] ?? 700) + (GEIST_KERNING[before + c] ?? 0);
    before = c;
  }
  return (w * size) / 1000;
};


/** The colour of a curve series: 0 to 6 are the return-period steps, 7 the accent, 8 the reference. */
export function seriesColor(p: Palette, i: number): string {
  if (i === 7) return p.accent;
  if (i === 8) return p.ref;
  return p.curve[Math.max(0, Math.min(6, i))];
}

/** 1, 2, 5 times a power of ten, inside [lo, hi]. */
export function niceTicks(lo: number, hi: number): number[] {
  const out: number[] = [];
  if (!(lo > 0) || !(hi > lo)) return out;
  for (let e = Math.floor(Math.log10(lo)) - 1; e <= Math.ceil(Math.log10(hi)) + 1; e++) {
    for (const m of [1, 2, 5]) {
      const v = m * 10 ** e;
      if (v >= lo && v <= hi) out.push(v);
    }
  }
  return out;
}

/**
 * Where the labels at the end of a chart's lines go. Each one stays as close to its own line as it can while
 * the labels keep `gap` between them and stay inside [lo, hi]: a crowded group is centred on its lines
 * instead of sliding down past them. `ys` is sorted from the top down.
 */
export function spreadLabels(ys: readonly number[], gap: number, lo: number, hi: number): number[] {
  // With i * gap taken off, "far enough apart" becomes "never going back up": the closest such list is the mean of each run that breaks the rule.
  const runs: { sum: number; n: number }[] = [];
  ys.forEach((y, i) => {
    runs.push({ sum: y - i * gap, n: 1 });
    while (runs.length > 1 && runs[runs.length - 2].sum / runs[runs.length - 2].n > runs[runs.length - 1].sum / runs[runs.length - 1].n) {
      const last = runs.pop()!;
      runs[runs.length - 1].sum += last.sum;
      runs[runs.length - 1].n += last.n;
    }
  });
  const top = Math.max(lo, hi - (ys.length - 1) * gap);
  return runs.flatMap((r) => Array.from({ length: r.n }, () => r.sum / r.n)).map((z, i) => Math.min(Math.max(z, lo), top) + i * gap);
}

const tickText = (v: number): string => (v >= 1 ? String(Math.round(v)) : String(Number(v.toPrecision(2))));

/** Heights the footer needs, so the tile area is what is left. Exposed for tests. */
export interface FooterLines {
  source: string[];
  retrieved: string[];
  url: string[];
}

export function buildScene(spec: BentoSpec, opts: SceneOptions): Scene {
  const F = FORMATS[opts.format];
  const og = opts.format === "og";
  const P = PALETTES[opts.theme];
  const W = F.w;
  const H = F.h;
  const u = og ? 1 : W / 1200;
  const narrow = F.cols === 2;
  /** Type and spacing unit: the stacked formats are shown about 390 px wide on a phone, so their type runs 1.7 times the wide card's. */
  const T = u * (narrow ? 1.7 : 1);
  const prims: Prim[] = [];
  const m = opts.measure;
  const mw = (s: string, size: number, weight: 400 | 600 = 400, mono = false) => m(s, size, weight, mono);
  const text = (x: number, y: number, s: string, size: number, color: string, o: { weight?: 400 | 600; mono?: boolean; align?: "l" | "r" | "c"; alpha?: number } = {}) => {
    prims.push({ t: "text", x, y, s, size, weight: o.weight ?? 400, color, mono: o.mono, align: o.align ?? "l", alpha: o.alpha });
  };
  const fit = (s: string, maxW: number, size: number, weight: 400 | 600 = 400, mono = false) => ellipsize(s, maxW, (z) => mw(z, size, weight, mono));
  const wrap = (s: string, maxW: number, size: number, maxLines: number, weight: 400 | 600 = 400, mono = false) => wrapText(s, maxW, (z) => mw(z, size, weight, mono), maxLines);

  // ---- header: title and place on the left, the brand and kind of picture on the right ----
  const pad = 28 * u * (narrow ? 1.45 : 1);
  const innerW = W - pad * 2;
  const logo = 28 * T;
  const kindSize = 16 * T;
  const brandSize = 24 * T;
  const rightW = Math.max(mw("OpenIDF", brandSize, 600) + logo + 10 * T, mw(spec.kind, kindSize, 400));
  const textW = innerW - rightW - 24 * T;
  const top = pad - 4 * T;
  // The OpenIDF mark: a rounded square with the falling curve of an IDF chart.
  const lx0 = W - pad - mw("OpenIDF", brandSize, 600) - logo - 10 * T;
  const ly0 = top + kindSize * 1.5;
  text(W - pad, top + kindSize, fit(spec.kind, rightW, kindSize), kindSize, P.muted, { align: "r" });
  prims.push({ t: "rect", x: lx0, y: ly0, w: logo, h: logo, fill: P.accent, r: 7 * T });
  prims.push({
    t: "path",
    rings: [[[lx0 + logo * 0.2, ly0 + logo * 0.25], [lx0 + logo * 0.38, ly0 + logo * 0.55], [lx0 + logo * 0.6, ly0 + logo * 0.7], [lx0 + logo * 0.82, ly0 + logo * 0.76]]],
    close: false,
    stroke: "#ffffff",
    sw: 2.6 * T,
  });
  text(W - pad, ly0 + logo * 0.78, "OpenIDF", brandSize, P.ink, { weight: 600, align: "r" });
  // A long title goes on a second line (smaller if it would still not fit), never cut with dots.
  const titleBase = 34 * T;
  let tSize = titleBase;
  let titleLines = wrap(spec.title, textW, tSize, 2, 600);
  while (tSize > titleBase * 0.7 && titleLines.join(" ").length < spec.title.length) {
    tSize *= 0.94;
    titleLines = wrap(spec.title, textW, tSize, 2, 600);
  }
  if (titleLines.length > 1) {
    tSize = Math.min(tSize, titleBase * 0.82);
    titleLines = wrap(spec.title, textW, tSize, 2, 600);
  }
  titleLines.forEach((l, k) => text(pad, top + tSize * (1 + k * 1.1), l, tSize, P.ink, { weight: 600 }));
  let y = top + tSize * (1 + (titleLines.length - 1) * 1.1);
  const subSize = 16 * T;
  for (const l of wrap(spec.where, textW, subSize, 2)) {
    y += subSize * 1.45;
    text(pad, y, l, subSize, P.muted);
  }
  const whenSize = 14.5 * T;
  for (const l of wrap(spec.when, innerW, whenSize, 2)) {
    y += whenSize * 1.4;
    text(pad, y, l, whenSize, P.muted);
  }
  const headerBottom = Math.max(y, ly0 + logo) + 6 * T;

  // ---- footer: source, the disclaimer, data version, address. All of it, in full, wrapped, never cut. ----
  const fs = (narrow ? 11.5 : 13.5) * T;
  const srcLines = wrap(spec.source, innerW, fs, 99);
  const cs = (narrow ? 12.5 : 14.5) * T;
  const licenceLines = spec.licence ? wrap(spec.licence, innerW, fs, 99) : [];
  const metaLines = spec.retrieved ? wrap(spec.retrieved, innerW, fs, 99, 400, true) : [];
  const urlLines = wrap(displayUrl(spec.url), innerW, fs, 99, 400, true);
  const lh = 1.36;
  const footH = (srcLines.length + licenceLines.length + metaLines.length + urlLines.length) * fs * lh + cs * 1.5 + pad * 0.72;
  const footTop = H - footH;
  prims.push({ t: "line", x1: pad, y1: footTop - 6 * T, x2: W - pad, y2: footTop - 6 * T, color: P.border, sw: 1 * u });
  let fy = footTop;
  for (const l of srcLines) {
    fy += fs * lh;
    text(pad, fy - fs * 0.28, l, fs, P.muted);
  }
  fy += cs * 1.5;
  text(pad, fy - cs * 0.5, NOT_DESIGN_VALUE, cs, P.warn, { weight: 600 });
  for (const l of licenceLines) {
    fy += fs * lh;
    text(pad, fy - fs * 0.28, l, fs, P.muted);
  }
  for (const l of metaLines) {
    fy += fs * lh;
    text(pad, fy - fs * 0.28, l, fs, P.muted, { mono: true });
  }
  for (const l of urlLines) {
    fy += fs * lh;
    text(pad, fy - fs * 0.28, l, fs, P.accent, { mono: true });
  }

  // ---- tiles ----
  const gap = 14 * (narrow ? 1.3 : 1) * u;
  const area: Rect = { x: pad, y: headerBottom + 8 * T, w: innerW, h: footTop - (headerBottom + 8 * T) - 18 * T };
  const list = tilesFor(spec.tiles, og).filter((x) => !x.tile.hideIn?.includes(opts.format)).map((x) => ({ ...x, h: F.cols <= 2 && x.tile.narrowH ? x.tile.narrowH : x.h, w: x.tile.fullRowIn?.includes(F.id) ? F.cols : x.w }));
  const packed = packTiles(
    list.map((t) => ({ id: t.tile.id, w: t.w, h: t.h })),
    F.cols,
    F.maxRows,
  );
  const rects = placeRects(packed, F.cols, area, gap);
  const placed: Tile[] = [];
  for (const { tile } of list) {
    const r = rects.get(tile.id);
    if (!r) continue;
    placed.push(tile);
    drawTile(tile, r);
  }

  function frame(r: Rect, label: string, right?: string): { x: number; y: number; w: number; h: number } {
    prims.push({ t: "rect", x: r.x, y: r.y, w: r.w, h: r.h, fill: P.tile, stroke: P.border, sw: 1 * u, r: 22 * T });
    const p = 18 * T;
    const ls = 15 * T;
    const rightW = right ? mw(right, ls, 600, true) + 12 * T : 0;
    text(r.x + p, r.y + p * 0.85 + ls * 0.8, fit(label, r.w - p * 2 - rightW, ls, 600), ls, P.muted, { weight: 600 });
    if (right) text(r.x + r.w - p, r.y + p * 0.85 + ls * 0.8, right, ls, P.ink, { weight: 600, mono: true, align: "r" });
    const top = r.y + p * 0.85 + ls + 10 * T;
    return { x: r.x + p, y: top, w: r.w - p * 2, h: r.y + r.h - p - top };
  }

  function drawTile(t: Tile, r: Rect): void {
    switch (t.kind) {
      case "stat":
        return drawStat(t, r);
      case "curves":
        return drawCurves(t, r);
      case "hyeto":
        return drawHyeto(t, r);
      case "text":
        return drawText(t, r);
      case "table":
        return drawTable(t, r);
    }
  }

  function drawStat(t: Extract<Tile, { kind: "stat" }>, r: Rect): void {
    const b = frame(r, t.label);
    const unitSize = 22 * T;
    const gap = 8 * T;
    // A card of a few facts is read at the size of a stamp: its words and notes are set to fill the tile.
    const ns = (t.big ? 21 : og ? 14 : 13.5) * T;
    // The notes are laid out first, in full, and the number is sized to what room is left, so no note is ever cut.
    const noteLines = [t.note, t.note2].filter((s): s is string => !!s).flatMap((n) => wrap(n, b.w, ns, 3));
    const noteH = noteLines.length ? noteLines.length * ns * 1.35 + 16 * T : 0;
    let size = Math.min((t.big ? 84 : og ? 52 : 60) * T, (b.h - noteH) / 0.95);
    size = Math.max(size, 20 * T);
    const need = (s: number) => mw(t.value, s, 600) + (t.unit ? gap + mw(t.unit, Math.min(unitSize, s * 0.4), 600) : 0);
    while (size > 18 * T && need(size) > b.w) size *= 0.93;
    const vy = b.y + size * 0.86;
    text(b.x, vy, t.value, size, P.ink, { weight: 600 });
    if (t.unit) text(b.x + mw(t.value, size, 600) + gap, vy, t.unit, Math.min(unitSize, size * 0.4), P.muted, { weight: 600 });
    let ny = vy + 10 * T;
    for (const l of noteLines) {
      ny += ns * 1.35;
      text(b.x, ny, l, ns, P.muted);
    }
  }

  /** Axis frame shared by the two charts. Returns the plot box. */
  function plotFrame(label: string, r: Rect, o: { leftTop: string; leftBottom: string; first: string; last: string; rightTop?: string; rightBottom?: string; rightLabelW?: number; peakText?: string; leftReserve?: string }) {
    const b = frame(r, label, o.peakText);
    const ls = (og ? 13 : 11) * T;
    const lw = Math.max(mw(o.leftTop, ls, 400, true), mw(o.leftBottom, ls, 400, true), o.leftReserve ? mw(o.leftReserve, ls, 400, true) : 0) + 12 * T;
    const rw = Math.max(o.rightLabelW ?? 0, o.rightTop ? mw(o.rightTop, ls, 400, true) + 8 * T : 0);
    const px = b.x + lw;
    const pw = b.w - lw - rw;
    const py = b.y + 4 * T;
    const ph = b.h - ls * 1.7 - 6 * T;
    text(b.x, py + ls * 0.9, o.leftTop, ls, P.muted, { mono: true });
    if (o.leftBottom) text(b.x, py + ph, o.leftBottom, ls, P.muted, { mono: true });
    prims.push({ t: "line", x1: px, y1: py + ph, x2: px + pw, y2: py + ph, color: P.muted, sw: 1 * T });
    text(px, py + ph + ls * 1.5, o.first, ls, P.muted, { mono: true });
    text(px + pw, py + ph + ls * 1.5, o.last, ls, P.muted, { mono: true, align: "r" });
    return { b, px, py, pw, ph, ls };
  }

  function drawCurves(t: CurvesTile, r: Rect): void {
    const all = t.series.flatMap((s) => s.values).filter((v): v is number => v !== null && v > 0);
    if (all.length === 0 || t.minutes.length < 2) {
      const b = frame(r, t.label);
      text(b.x, b.y + 20 * T, "No values are published for this selection.", 14 * T, P.muted);
      return;
    }
    const lo = Math.min(...all) / 1.15;
    const hi = Math.max(...all) * 1.15;
    const ticks = niceTicks(lo, hi);
    const ls = (og ? 13 : 11) * T;
    // end labels need room on the right
    const lead = 20 * T;
    const labelW = Math.max(...t.series.filter((s) => !(s.dashed && t.series.length > 4)).map((s) => mw(s.label, ls, 600, false))) + lead + 6 * T;
    // The scale is padded past the data so lines do not touch the frame, so the padded ends are not printed:
    // only the unit sits at the top, and the numbers are the 1-2-5 gridline ticks below.
    const widest = ticks.reduce((a, tv) => (tickText(tv).length > a.length ? tickText(tv) : a), "");
    const f = plotFrame(t.label, r, { leftTop: t.unit, leftBottom: "", leftReserve: widest, first: t.first, last: t.last, rightLabelW: labelW });
    const xmin = Math.log(t.minutes[0]);
    const xmax = Math.log(t.minutes[t.minutes.length - 1]);
    const sx = (mins: number) => f.px + ((Math.log(mins) - xmin) / (xmax - xmin)) * f.pw;
    const sy = (v: number) => f.py + (1 - (Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * f.ph;
    // grid: horizontal ticks at 1-2-5 values, vertical at each published duration
    for (const tv of ticks) {
      const yy = sy(tv);
      if (yy < f.py + ls * 1.6 || yy > f.py + f.ph - ls * 1.45) continue;
      prims.push({ t: "line", x1: f.px, y1: yy, x2: f.px + f.pw, y2: yy, color: P.border, sw: 1 * T, dash: [3 * T, 4 * T] });
      text(f.px - 6 * T, yy + ls * 0.35, tickText(tv), ls, P.muted, { mono: true, align: "r" });
    }
    // duration ticks: label those that do not collide
    let lastX = -1e9;
    t.minutes.forEach((mins, i) => {
      const xx = sx(mins);
      prims.push({ t: "line", x1: xx, y1: f.py + f.ph, x2: xx, y2: f.py + f.ph + 4 * T, color: P.muted, sw: 1 * T });
      const lab = durationLabel(mins);
      const lwid = mw(lab, ls, 400, true);
      const firstOrLast = i === 0 || i === t.minutes.length - 1;
      if (!firstOrLast && xx - lastX > lwid + 10 * T && xx + lwid / 2 < f.px + f.pw - mw(t.last, ls, 400, true) - 8 * T && xx - lwid / 2 > f.px + mw(t.first, ls, 400, true) + 8 * T) {
        text(xx, f.py + f.ph + ls * 1.5, lab, ls, P.muted, { mono: true, align: "c" });
        lastX = xx;
      }
    });
    // lines
    const ends: { y: number; label: string; color: string }[] = [];
    for (const s of t.series) {
      const color = seriesColor(P, s.color);
      const segs: Pt[][] = [];
      let cur: Pt[] = [];
      s.values.forEach((v, i) => {
        if (v === null || !(v > 0)) {
          if (cur.length) segs.push(cur);
          cur = [];
          return;
        }
        cur.push([sx(t.minutes[i]), sy(v)]);
      });
      if (cur.length) segs.push(cur);
      for (const seg of segs) {
        if (seg.length > 1) prims.push({ t: "path", rings: [seg], close: false, stroke: color, sw: 2.2 * T, dash: s.dashed ? [7 * T, 5 * T] : undefined });
        for (const p of seg) prims.push({ t: "circle", x: p[0], y: p[1], r: 2.8 * T, fill: P.panel, stroke: color, sw: 1.8 * T });
      }
      let li = s.values.length - 1;
      while (li >= 0 && (s.values[li] === null || !((s.values[li] as number) > 0))) li--;
      // with many lines, only the solid ones are named at the end; the tile label says what dashed means
      if (li >= 0 && !(s.dashed && t.series.length > 4)) ends.push({ y: sy(s.values[li] as number), label: s.label, color });
    }
    // end labels: kept apart, each tied to the end of its own line; the words are in ink, as the darkest curves are too dim to read
    ends.sort((a, b) => a.y - b.y);
    const at = spreadLabels(ends.map((e) => e.y), ls * 1.25, f.py + ls * 0.4, f.py + f.ph - 2 * T);
    const x0 = f.px + f.pw;
    ends.forEach((e, i) => {
      prims.push({ t: "line", x1: x0 + 4 * T, y1: e.y, x2: x0 + lead - 3 * T, y2: at[i], color: e.color, sw: 1 * T, alpha: 0.6 });
      text(x0 + lead, at[i] + ls * 0.35, e.label, ls, P.ink, { weight: 600 });
    });
  }

  function drawHyeto(t: HyetoTile, r: Rect): void {
    const n = t.stepMm.length;
    const total = t.cumMm.length ? t.cumMm[t.cumMm.length - 1] : 0;
    const maxStep = n ? Math.max(...t.stepMm) : 0;
    const ls = (og ? 13 : 11) * T;
    const stepTop = `${maxStep.toFixed(2)} mm`;
    const totTop = `${total.toFixed(2)} mm`;
    const f = plotFrame(t.label, r, { leftTop: stepTop, leftBottom: "0", first: t.first, last: t.last, rightTop: totTop, rightBottom: "0" });
    if (n === 0 || !(maxStep > 0)) return;
    const slot = f.pw / n;
    const bw = Math.max(0.6 * T, slot * 0.86);
    t.stepMm.forEach((v, i) => {
      const bh = Math.max(v > 0 ? 1 * T : 0, (v / maxStep) * f.ph);
      prims.push({ t: "rect", x: f.px + slot * i + (slot - bw) / 2, y: f.py + f.ph - bh, w: bw, h: bh, fill: P.accent, alpha: i === t.peakIndex ? 1 : 0.55 });
    });
    const cum: Pt[] = [[f.px, f.py + f.ph]];
    t.cumMm.forEach((v, i) => cum.push([f.px + slot * (i + 1), f.py + f.ph - (total > 0 ? (v / total) * f.ph : 0)]));
    prims.push({ t: "path", rings: [cum], close: false, stroke: P.ref, sw: 2.4 * T });
    // right scale (running total) and a small key
    text(f.px + f.pw + 6 * T, f.py + ls * 0.9, totTop, ls, P.ref, { mono: true });
    text(f.px + f.pw + 6 * T, f.py + f.ph, "0", ls, P.ref, { mono: true });
    // key, centred under the axis between the first and last labels
    const k1 = "Rain in each step (left)";
    const k2 = "Running total (right)";
    const w1 = mw(k1, ls, 400) + 15 * T;
    const w2 = mw(k2, ls, 400) + 30 * T;
    const kx = f.px + f.pw / 2 - (w1 + w2 + 18 * T) / 2;
    const ky = f.py + f.ph + ls * 1.5;
    prims.push({ t: "rect", x: kx, y: ky - ls * 0.8, w: 10 * T, h: 10 * T, fill: P.accent });
    text(kx + 15 * T, ky, k1, ls, P.ink);
    const lx = kx + w1 + 18 * T;
    prims.push({ t: "line", x1: lx, y1: ky - ls * 0.3, x2: lx + 22 * T, y2: ky - ls * 0.3, color: P.ref, sw: 2.4 * T });
    text(lx + 28 * T, ky, k2, ls, P.ink);
  }

  function drawText(t: Extract<Tile, { kind: "text" }>, r: Rect): void {
    const b = frame(r, t.label);
    const footH2 = t.foot ? 20 * T : 0;
    const avail = b.h - footH2;
    // The text is set at its normal size and shrunk until all of it fits, so no line is ever dropped.
    let ts = (t.big ? (og ? 38 : 30) : og ? 16 : 14.5) * T;
    const layout = (size: number) => t.lines.map((para) => wrap(para, b.w, size, 12));
    const heightOf = (size: number) => layout(size).reduce((acc, ls) => acc + ls.length * size * 1.38 + size * 0.4, 0) - size * 0.4;
    while (ts > 12 * T && heightOf(ts) > avail) ts *= 0.94;
    const lh2 = ts * 1.38;
    let ty = b.y;
    for (const lines of layout(ts)) {
      for (const l of lines) {
        ty += lh2;
        text(b.x, ty - ts * 0.2, l, ts, P.ink);
      }
      ty += ts * 0.4;
    }
    if (t.foot) text(b.x, b.y + b.h, fit(t.foot, b.w, 12 * T), 12 * T, P.muted);
  }

  function drawTable(t: Extract<Tile, { kind: "table" }>, r: Rect): void {
    const b = frame(r, t.label);
    const nRows = t.rows.length + 1;
    const noteH = t.note ? 18 * T : 0;
    const rowH = Math.min(38 * T, (b.h - noteH) / nRows);
    const ts = Math.min(17 * T, rowH * 0.58);
    const cols = t.head.length;
    const left = new Set(t.leftCols ?? [0]);
    const cells = [t.head, ...t.rows];
    const widths = Array.from({ length: cols }, (_, c) => Math.max(...cells.map((row) => mw(row[c] ?? "", ts, c === 0 || row === t.head ? 600 : 400, true))));
    const gapMin = 12 * T;
    const gapX = cols > 1 ? Math.max(gapMin, (b.w - widths.reduce((a, w) => a + w, 0)) / (cols - 1)) : 0;
    const xs: number[] = [];
    let x = b.x;
    for (let c = 0; c < cols; c++) {
      xs.push(x);
      x += widths[c] + gapX;
    }
    const put = (s: string, c: number, yy: number, color: string, weight: 400 | 600) => {
      if (left.has(c)) text(xs[c], yy, s, ts, color, { mono: true, weight });
      else text(xs[c] + widths[c], yy, s, ts, color, { mono: true, weight, align: "r" });
    };
    t.head.forEach((h, c) => put(h, c, b.y + rowH * 0.7, P.muted, 600));
    prims.push({ t: "line", x1: b.x, y1: b.y + rowH * 0.95, x2: b.x + b.w, y2: b.y + rowH * 0.95, color: P.border, sw: 1 * T });
    t.rows.forEach((row, i) => {
      const yy = b.y + rowH * (i + 1) + rowH * 0.7;
      row.forEach((cell, c) => put(cell, c, yy, c === 0 ? P.muted : P.ink, c === 0 ? 600 : 400));
    });
    if (t.note) text(b.x, b.y + b.h - 2 * T, fit(t.note, b.w, 11.5 * T), 11.5 * T, P.muted);
  }

  return { w: W, h: H, bg: P.bg, prims, alt: altText(spec, placed), dropped: packed.dropped };
}

/** Plain words for the picture, from the tiles that made it in. */
export function altText(spec: BentoSpec, placed: readonly Tile[]): string {
  const parts = [`${spec.kind}: ${spec.title}.`, `${spec.where}.`, `${spec.when}.`];
  for (const t of placed) {
    if (t.kind === "stat") parts.push(`${t.label}: ${t.value}${t.unit ? ` ${t.unit}` : ""}${t.note ? `, ${t.note}` : ""}.`);
    else if (t.kind === "curves") parts.push(`${t.label}: ${t.series.map((s) => s.label).join(", ")}, from ${t.first} to ${t.last}.`);
    else if (t.kind === "hyeto") parts.push(`${t.label}: ${t.stepMm.length} steps, peak in step ${t.peakIndex + 1}, from ${t.first} to ${t.last}.`);
    else if (t.kind === "text") parts.push(`${t.label}: ${t.lines[0] ?? ""}`);
    else if (t.kind === "table") parts.push(`${t.label}: a table of ${t.rows.length} rows.`);
  }
  parts.push(`Source: ${spec.source}`, NOT_DESIGN_VALUE, ...(spec.licence ? [spec.licence] : []), `Page: ${displayUrl(spec.url)}.`);
  return parts.join(" ").replace(/\s+/g, " ");
}
