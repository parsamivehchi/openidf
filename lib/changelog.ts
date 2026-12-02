// Copied from Stormwatch lib/changelog.ts (parsamivehchi/stormwatch). Same format, same parser.
// Version history: reads CHANGELOG.md into releases for the "What's new" page.
//
// Plain module with no imports, so `node --test` and scripts/build-changelog.mjs can use it directly.
//
// The format CHANGELOG.md keeps:
//   ## 2026-12-01          a release, newest first (a heading that is not a date, e.g. "Earlier", is kept as text)
//   - One change.          an item; following lines indented by two or more spaces continue it
// Anything before the first "## " heading (the title and intro) is left out.

export interface Release {
  /** The heading as written, e.g. "2026-12-01" or "Earlier". */
  heading: string;
  /** "YYYY-MM-DD" when the heading is a date, else null. */
  date: string | null;
  /** One string per change, wrapped lines joined with a single space. May contain `code` spans. */
  items: string[];
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function parseChangelog(md: string): Release[] {
  const out: Release[] = [];
  let current: Release | null = null;
  let item: string | null = null;
  const flush = () => {
    if (current && item !== null) current.items.push(item.trim());
    item = null;
  };
  for (const raw of md.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.replace(/\s+$/, "");
    const h = /^##\s+(.+)$/.exec(line);
    if (h) {
      flush();
      const heading = h[1].trim();
      current = { heading, date: DATE.test(heading) ? heading : null, items: [] };
      out.push(current);
      continue;
    }
    if (!current) continue;
    const li = /^[-*]\s+(.*)$/.exec(line);
    if (li) {
      flush();
      item = li[1];
      continue;
    }
    if (item !== null && /^\s{2,}\S/.test(line)) {
      item += ` ${line.trim()}`;
      continue;
    }
    if (line === "") continue;
    flush();
  }
  flush();
  return out;
}

/** Splits an item into plain text and `code` parts, for rendering code in the mono face. */
export function splitCode(text: string): { code: boolean; text: string }[] {
  const parts: { code: boolean; text: string }[] = [];
  const re = /`([^`]+)`/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) parts.push({ code: false, text: text.slice(last, m.index) });
    parts.push({ code: true, text: m[1] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ code: false, text: text.slice(last) });
  return parts;
}
