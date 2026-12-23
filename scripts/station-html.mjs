// Reading a station page's HTML the way a reader with no script sees it. Used by
// check-station-tables.mjs and by the tests.

/** The cells of the table with this unit in its caption, inside <main>: one row per duration. */
export function rows(html, unit) {
  const main = /<main[\s>].*?<\/main>/s.exec(html)?.[0] ?? "";
  const caption = new RegExp(`<caption[^>]*>[^<]*rainfall ${unit} by duration and return period</caption>.*?<tbody>(.*?)</tbody>`, "s").exec(main);
  if (!caption) return null;
  return [...caption[1].matchAll(/<tr>(.*?)<\/tr>/g)].map((r) => [...r[1].matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/g)].map((c) => c[1]));
}

/** True when React sent part of the page hidden, for a script to move into place. */
export const sentHidden = (html) => html.includes('hidden id="S:');
