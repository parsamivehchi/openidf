// Ported from Stormwatch lib/share/layout.ts (commit 090df7b, parsamivehchi/stormwatch). Change: a tile can ask to be placed first in the link preview.
// Share pictures: where each tile goes. Pure grid packing, no drawing.
//
// Tiles are placed first-fit, left to right then top to bottom, in the order the page gave them (most
// important first). A tile wider than the grid is narrowed to it. A tile that would end below the last
// allowed row is left out and its id is reported, so a picture never shows a half tile. The rows that
// ended up used are then stretched over the height available, so the grid always fills the sheet.
import type { Tile } from "./types.ts";

export interface Placement {
  id: string;
  col: number;
  row: number;
  w: number;
  h: number;
}

export interface Packed {
  placements: Placement[];
  rows: number;
  dropped: string[];
}

export function packTiles(tiles: readonly { id: string; w: number; h: number }[], cols: number, maxRows: number): Packed {
  const used: boolean[][] = [];
  const free = (r: number, c: number): boolean => !(used[r] && used[r][c]);
  const mark = (r: number, c: number) => {
    (used[r] ??= [])[c] = true;
  };
  const placements: Placement[] = [];
  const dropped: string[] = [];
  let rows = 0;
  for (const t of tiles) {
    const w = Math.max(1, Math.min(Math.round(t.w), cols));
    const h = Math.max(1, Math.round(t.h));
    let at: { r: number; c: number } | null = null;
    for (let r = 0; r + h <= maxRows && !at; r++) {
      for (let c = 0; c + w <= cols && !at; c++) {
        let ok = true;
        for (let rr = r; rr < r + h && ok; rr++) for (let cc = c; cc < c + w; cc++) if (!free(rr, cc)) ok = false;
        if (ok) at = { r, c };
      }
    }
    if (!at) {
      dropped.push(t.id);
      continue;
    }
    for (let rr = at.r; rr < at.r + h; rr++) for (let cc = at.c; cc < at.c + w; cc++) mark(rr, cc);
    placements.push({ id: t.id, col: at.c, row: at.r, w, h });
    rows = Math.max(rows, at.r + h);
  }
  return { placements, rows, dropped };
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Pixel rectangles of the placements inside `area`, with `gap` between tiles. Rows are stretched to fill the height. */
export function placeRects(p: Packed, cols: number, area: Rect, gap: number): Map<string, Rect> {
  const out = new Map<string, Rect>();
  if (p.rows === 0) return out;
  const cw = (area.w - gap * (cols - 1)) / cols;
  const rh = (area.h - gap * (p.rows - 1)) / p.rows;
  for (const t of p.placements) {
    out.set(t.id, {
      x: area.x + t.col * (cw + gap),
      y: area.y + t.row * (rh + gap),
      w: t.w * cw + (t.w - 1) * gap,
      h: t.h * rh + (t.h - 1) * gap,
    });
  }
  return out;
}

/** The tiles a format uses, with the size each one has there. The link preview takes only tiles that name an `og` size. */
export function tilesFor<T extends Tile>(tiles: readonly T[], og: boolean): { tile: T; w: number; h: number }[] {
  if (!og) return tiles.map((tile) => ({ tile, w: tile.w, h: tile.h }));
  const list = tiles.flatMap((tile) => (tile.og ? [{ tile, w: tile.og.w, h: tile.og.h }] : []));
  return [...list.filter((t) => t.tile.og?.first), ...list.filter((t) => !t.tile.og?.first)];
}
