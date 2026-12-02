// Share pictures: a plain card for a page whose numbers cannot be read on the server (a station file
// that did not load, or a page with no choice made yet). It says what the page is and prints no number.
import type { BentoSpec } from "../types.ts";

export function buildCardSpec(i: { kind: string; title: string; where: string; what: string[]; source: string; retrieved: string; url: string; fileStem: string }): BentoSpec {
  return {
    kind: i.kind,
    title: i.title,
    where: i.where,
    when: "Open the page for the values",
    tiles: [{ id: "what", kind: "text", label: "What the page shows", lines: i.what, w: 4, h: 2, narrowH: 2, fullRowIn: ["square", "tall"], og: { w: 4, h: 2 } }],
    source: i.source,
    retrieved: i.retrieved,
    url: i.url,
    fileStem: i.fileStem,
  };
}
