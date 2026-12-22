// Writes lib/share/geist-widths.ts: the advance width of each character in the font the server draws
// link previews with (Geist Regular, shipped inside Next). The layout can then place text by its real
// width instead of a guess. Run it again after a Next upgrade; tests/share/geist.test.ts fails when
// the font and the table no longer agree.
//
// Usage: node scripts/build-geist-widths.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const FONT = new URL("../node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf", import.meta.url);
const OUT = new URL("../lib/share/geist-widths.ts", import.meta.url);

/** Printable ASCII, then the few other characters the cards print. */
export const CHARS = [...Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)), "\u00a0", "\u00b0", "\u00b2", "\u00b3", "\u00b7", "\u00d7", "\u00e9", "\u00e8", "\u00ea", "\u00e7", "\u00e0", "\u00f4", "\u00c9", "\u2019"];

/** The characters of a printed number. The renderer sets some pairs of them closer, so whatever follows a number needs to know. */
export const KERNED = [..."0123456789.,-+"];

/** The font's tables, its units per em and a character to glyph lookup (cmap format 4). */
function open(buf) {
  const tables = {};
  for (let i = 0, n = buf.readUInt16BE(4); i < n; i++) {
    const o = 12 + i * 16;
    tables[buf.toString("latin1", o, o + 4)] = buf.readUInt32BE(o + 8);
  }
  const upm = buf.readUInt16BE(tables.head + 18);
  const nMetrics = buf.readUInt16BE(tables.hhea + 34);
  const cmap = tables.cmap;
  let sub = null;
  for (let i = 0, n = buf.readUInt16BE(cmap + 2); i < n; i++) {
    const at = cmap + buf.readUInt32BE(cmap + 4 + i * 8 + 4);
    if (buf.readUInt16BE(at) === 4) sub = at;
  }
  if (sub === null) throw new Error("no format 4 character map in the font");
  const segX2 = buf.readUInt16BE(sub + 6);
  const ends = sub + 14;
  const starts = ends + segX2 + 2;
  const deltas = starts + segX2;
  const ranges = deltas + segX2;
  const glyph = (code) => {
    for (let s = 0; s < segX2; s += 2) {
      if (code > buf.readUInt16BE(ends + s)) continue;
      const start = buf.readUInt16BE(starts + s);
      if (code < start) return 0;
      const delta = buf.readUInt16BE(deltas + s);
      const range = buf.readUInt16BE(ranges + s);
      if (range === 0) return (code + delta) & 0xffff;
      const g = buf.readUInt16BE(ranges + s + range + (code - start) * 2);
      return g === 0 ? 0 : (g + delta) & 0xffff;
    }
    return 0;
  };
  return { tables, upm, nMetrics, glyph };
}

/** Widths in thousandths of the type size, read from the font's cmap and hmtx tables. */
export function readWidths(buf) {
  const { tables, upm, nMetrics, glyph } = open(buf);
  const out = {};
  for (const c of CHARS) {
    const g = glyph(c.codePointAt(0));
    if (g === 0) continue;
    out[c] = Math.round((buf.readUInt16BE(tables.hmtx + Math.min(g, nMetrics - 1) * 4) / upm) * 1000);
  }
  return out;
}

/** The ranges of a coverage (index) or class (value) table, as [first glyph, last glyph, value at first]. */
function ranges(buf, at) {
  const n = buf.readUInt16BE(at + 2);
  const out = [];
  for (let i = 0; i < n; i++) out.push([0, 2, 4].map((o) => buf.readUInt16BE(at + 4 + i * 6 + o)));
  return out;
}

/** The class of a glyph in a class definition table, 0 when it is not listed. */
function classOf(buf, at, g) {
  if (buf.readUInt16BE(at) === 2) return ranges(buf, at).find((r) => g >= r[0] && g <= r[1])?.[2] ?? 0;
  const i = g - buf.readUInt16BE(at + 2);
  return i >= 0 && i < buf.readUInt16BE(at + 4) ? buf.readUInt16BE(at + 6 + i * 2) : 0;
}

/** Where a glyph stands in a coverage table, -1 when it is not covered. */
function coverage(buf, at, g) {
  if (buf.readUInt16BE(at) === 2) {
    const r = ranges(buf, at).find((x) => g >= x[0] && g <= x[1]);
    return r ? r[2] + g - r[0] : -1;
  }
  for (let i = 0, n = buf.readUInt16BE(at + 2); i < n; i++) if (buf.readUInt16BE(at + 4 + i * 2) === g) return i;
  return -1;
}

/**
 * Kerning of the pairs of KERNED in thousandths of the type size, from the pair tables of the font's GPOS "kern"
 * feature. They are read in the feature's own order and the first one that covers the pair decides, as the
 * renderer does (checked against drawn numbers, 2026-12-21). Pairs with none are left out.
 */
export function readKerning(buf) {
  const { tables, upm, glyph } = open(buf);
  const u16 = (o) => buf.readUInt16BE(o);
  const gpos = tables.GPOS;
  const features = gpos + u16(gpos + 6);
  const lookups = gpos + u16(gpos + 8);
  const subtables = [];
  for (let i = 0; i < u16(features); i++) {
    const o = features + 2 + i * 6;
    if (buf.toString("latin1", o, o + 4) !== "kern") continue;
    const f = features + u16(o + 4);
    for (let k = 0; k < u16(f + 2); k++) {
      const l = lookups + u16(lookups + 2 + u16(f + 4 + k * 2) * 2);
      if (u16(l) !== 2) throw new Error("a kern lookup is not a pair table");
      for (let j = 0; j < u16(l + 4); j++) subtables.push(l + u16(l + 6 + j * 2));
    }
    break;
  }
  const pair = (a, b) => {
    for (const st of subtables) {
      if (u16(st + 4) !== 4 || u16(st + 6) !== 0) throw new Error("a pair table holds more than an advance");
      const at = coverage(buf, st + u16(st + 2), a);
      if (at < 0) continue;
      if (u16(st) === 2) return buf.readInt16BE(st + 16 + (classOf(buf, st + u16(st + 8), a) * u16(st + 14) + classOf(buf, st + u16(st + 10), b)) * 2);
      const set = st + u16(st + 10 + at * 2);
      for (let i = 0; i < u16(set); i++) if (u16(set + 2 + i * 4) === b) return buf.readInt16BE(set + 4 + i * 4);
    }
    return 0;
  };
  const out = {};
  for (const a of KERNED) {
    for (const b of KERNED) {
      const v = Math.round((pair(glyph(a.codePointAt(0)), glyph(b.codePointAt(0))) / upm) * 1000);
      if (v !== 0) out[a + b] = v;
    }
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const font = readFileSync(FONT);
  const w = readWidths(font);
  const pairs = Object.entries(readKerning(font)).map(([c, n]) => `${JSON.stringify(c)}: ${n}`).join(", ");
  const key = (c) => (c.codePointAt(0) > 126 ? `"\\u${c.codePointAt(0).toString(16).padStart(4, "0")}"` : JSON.stringify(c));
  const body = Object.entries(w).map(([c, n]) => `${key(c)}: ${n}`).join(", ");
  writeFileSync(OUT, `// GENERATED by scripts/build-geist-widths.mjs from Geist Regular (SIL Open Font License), the font Next draws\n// link previews with. Do not edit. Character widths in thousandths of the type size.\nexport const GEIST_WIDTHS: Readonly<Record<string, number>> = { ${body} };\n\n/** How much closer (minus) the font sets a pair inside a number, same unit. */\nexport const GEIST_KERNING: Readonly<Record<string, number>> = { ${pairs} };\n`);
  console.log(`geist widths: ${Object.keys(w).length} characters`);
}
