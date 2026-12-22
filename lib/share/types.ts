// Share pictures: shared contracts. Ported from Stormwatch lib/share/types.ts (commit 090df7b,
// parsamivehchi/stormwatch) and adapted: the tiles are the ones OpenIDF needs (stat, text, table,
// a multi-line log-log curves chart, a hyetograph) and the footer always prints the source, the data
// version, the "not a design value" sentence in full and the page address.
//
// A share picture is a "bento": a title block, a grid of tiles and a footer. Pages build a BentoSpec
// from the data they already hold; lib/share/scene.ts turns it into a list of drawing primitives; the
// browser paints those on a canvas and the server paints the same list for link previews.
//
// Plain module. Files in lib/share/ import each other with relative paths WITH the .ts extension and
// import nothing through "@/", so `node --test` can run them without a bundler.
//
// House rules: every number comes from data or a formula. null = no data, never 0.

export type FormatId = "wide" | "square" | "tall" | "og";
export type ThemeId = "light" | "dark";
export type Tone = "plain" | "accent" | "warn";

export interface FormatSpec {
  id: FormatId;
  label: string;
  /** What the size is good for, in a few words. */
  use: string;
  w: number;
  h: number;
  /** Columns of the tile grid. */
  cols: number;
  /** Most rows of tiles that fit; tiles that do not fit are left out. */
  maxRows: number;
}

export const FORMATS: Record<FormatId, FormatSpec> = {
  wide: { id: "wide", label: "Wide", use: "slides, reports, email", w: 1600, h: 900, cols: 4, maxRows: 3 },
  square: { id: "square", label: "Square", use: "posts, chat, photo feeds", w: 1200, h: 1200, cols: 2, maxRows: 10 },
  tall: { id: "tall", label: "Tall", use: "phones, stories", w: 1080, h: 1350, cols: 2, maxRows: 12 },
  og: { id: "og", label: "Link preview", use: "the picture shown when the link is pasted", w: 1200, h: 630, cols: 4, maxRows: 2 },
};
export const FORMAT_IDS: FormatId[] = ["wide", "square", "tall", "og"];
/** The formats a person picks between. The link preview is built on the server for every page. */
export const PICKABLE: FormatId[] = ["wide", "square", "tall"];

interface TileBase {
  id: string;
  /** Columns and rows in the wide grid (4 columns). Columns are capped to the format's own count. */
  w: number;
  h: number;
  /** Rows of the tile in the two-column formats (square, tall), which have rows to spare. */
  narrowH?: number;
  /** Formats where the tile takes a full row, so a half-width tile does not leave an empty half beside it. */
  fullRowIn?: FormatId[];
  /** Formats where the tile is left out on purpose (its facts are in the footer or on the page). */
  hideIn?: FormatId[];
  /** When set, the tile is used in the link preview, with this size. */
  og?: { w: number; h: number; /** Placed before the other tiles there. */ first?: boolean };
  label: string;
}

export interface StatTile extends TileBase {
  kind: "stat";
  value: string;
  unit?: string;
  note?: string;
  note2?: string;
  tone?: Tone;
  /** Set large, for a card that is only a few of these. */
  big?: boolean;
}

export interface CurveSeries {
  label: string;
  /** One value per entry of the tile's `minutes`; null = not published (a gap, never zero). */
  values: (number | null)[];
  /** 0 to 6: the seven return-period colours of the page's chart; 7 the accent; 8 the reference colour. */
  color: number;
  dashed?: boolean;
}

/** Log-log chart of rain against duration, one line per series, as the page's chart draws it. */
export interface CurvesTile extends TileBase {
  kind: "curves";
  unit: string;
  /** Durations in minutes, increasing. */
  minutes: number[];
  series: CurveSeries[];
  /** Duration labels printed under the x axis (first and last). */
  first: string;
  last: string;
  note?: string;
}

/** A design storm: rain per step as bars, the running total as a line on its own scale. */
export interface HyetoTile extends TileBase {
  kind: "hyeto";
  /** Depth in each step, mm, in time order. */
  stepMm: number[];
  /** Running total after each step, mm. */
  cumMm: number[];
  /** Index of the peak step. */
  peakIndex: number;
  first: string;
  last: string;
  note?: string;
}

export interface TextTile extends TileBase {
  kind: "text";
  lines: string[];
  foot?: string;
  /** A plain card with a sentence or two and nothing else: the text is set large so it fills the tile. */
  big?: boolean;
}

export interface TableTile extends TileBase {
  kind: "table";
  head: string[];
  rows: string[][];
  /** Columns set left aligned (default: the first). The others are right aligned, for numbers. */
  leftCols?: number[];
  note?: string;
}

export type Tile = StatTile | CurvesTile | HyetoTile | TextTile | TableTile;

export interface BentoSpec {
  /** Short name of the kind of picture, shown at the top right ("Station curves"). */
  kind: string;
  title: string;
  /** Where, in words. */
  where: string;
  /** What version or date the numbers are. */
  when: string;
  tiles: Tile[];
  /** The source line, printed in full. */
  source: string;
  /** The data version, when the source line does not already carry it (empty: no line is printed). */
  retrieved: string;
  /** One short licence line (empty or absent: no line is printed). */
  licence?: string;
  /** Full address of the page the picture came from, state in the query. */
  url: string;
  /** File name stem, no extension. */
  fileStem: string;
}

// ---- drawing primitives ----

export type Pt = [number, number];
export type Prim =
  | { t: "rect"; x: number; y: number; w: number; h: number; fill?: string; stroke?: string; sw?: number; r?: number; alpha?: number }
  | { t: "line"; x1: number; y1: number; x2: number; y2: number; color: string; sw: number; dash?: number[]; alpha?: number }
  | { t: "path"; rings: Pt[][]; close: boolean; fill?: string; stroke?: string; sw?: number; alpha?: number; dash?: number[] }
  | { t: "circle"; x: number; y: number; r: number; fill?: string; stroke?: string; sw?: number; alpha?: number }
  | { t: "text"; x: number; y: number; s: string; size: number; weight: 400 | 600; color: string; mono?: boolean; align?: "l" | "r" | "c"; alpha?: number };

export interface Scene {
  w: number;
  h: number;
  bg: string;
  prims: Prim[];
  /** Plain-words description of the picture, for alt text and the sheet. */
  alt: string;
  /** Tiles left out because they did not fit. */
  dropped: string[];
}

/** Width of a string in px at a size and weight. The browser measures; the server estimates. */
export type Measure = (s: string, size: number, weight: 400 | 600, mono: boolean) => number;
