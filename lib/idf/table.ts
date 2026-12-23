// The text of one station table, cell by cell. ValueTable draws these strings both on the server (the
// HTML a search engine or a script reads) and in the browser, so the two cannot differ. Plain module.
import { num } from "../num.ts";

/** One row per duration, one cell per return period. A value ECCC does not publish reads "n/a", never 0. */
export function tableCells(values: (null | (number | null)[])[], rows: number, columns: number, decimals: number): string[][] {
  return Array.from({ length: rows }, (_, i) => Array.from({ length: columns }, (_, k) => num(values[i]?.[k] ?? null, decimals)));
}

/** True when at least one value is published. A table of nothing but "n/a" is said in words instead. */
export function hasValues(values: (null | (number | null)[])[]): boolean {
  return values.some((row) => row?.some((v) => v !== null));
}
