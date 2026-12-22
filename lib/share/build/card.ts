// Share pictures: a plain card for a page whose numbers cannot be read on the server (a station file
// that did not load, or a page with no choice made yet). It says what the page is and prints no number.
import type { BentoSpec } from "../types.ts";

interface CardIn {
  kind: string;
  title: string;
  where: string;
  source: string;
  licence?: string;
  url: string;
  fileStem: string;
}

/** A card with a sentence or two, set large so the tile is full, not a small line in an empty box. */
export function buildCardSpec(i: CardIn & { what: string[]; retrieved?: string }): BentoSpec {
  return {
    kind: i.kind,
    title: i.title,
    where: i.where,
    when: "Open the page for the values",
    tiles: [{ id: "what", kind: "text", label: "What the page shows", lines: i.what, big: true, w: 4, h: 2, narrowH: 2, fullRowIn: ["square", "tall"], og: { w: 4, h: 2 } }],
    source: i.source,
    ...(i.licence ? { licence: i.licence } : {}),
    retrieved: i.retrieved ?? "",
    url: i.url,
    fileStem: i.fileStem,
  };
}

/** A card of a few short facts about the page, each its own tile with a big word: what a page with no choices made yet can say without a number. */
export function buildIntroSpec(i: CardIn & { facts: { label: string; value: string; note: string; w?: number }[] }): BentoSpec {
  return {
    kind: i.kind,
    title: i.title,
    where: i.where,
    when: "Choose the settings on the page",
    tiles: i.facts.map((f, k) => ({ id: `fact${k}`, kind: "stat" as const, label: f.label, value: f.value, note: f.note, big: true, w: f.w ?? 2, h: 1, narrowH: 1, og: { w: f.w ?? 2, h: 1 } })),
    source: i.source,
    ...(i.licence ? { licence: i.licence } : {}),
    retrieved: "",
    url: i.url,
    fileStem: i.fileStem,
  };
}
