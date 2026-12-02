// Share pictures: pure text helpers. File names, addresses, wrapping. Ported from Stormwatch
// lib/share/format.ts (commit 090df7b, parsamivehchi/stormwatch) and trimmed to what OpenIDF uses.
// null = "no data", never 0. Plain module (relative imports with the .ts extension only).

const DASHES = new RegExp("[" + String.fromCharCode(0x2013, 0x2014) + "]", "g");

/** Words only: the house rule bans long dashes anywhere, including text that comes from a source. */
export function clean(s: string): string {
  return s.replace(DASHES, " - ").replace(/\s+/g, " ").trim();
}

const KEEP = new Set(["CCG", "CDA", "BC", "WA", "OR", "USA", "CS", "RCS", "AES", "ECCC", "UBC", "YVR", "II", "III", "IDF", "GHD"]);
const SMALL = new Set(["at", "near", "of", "the", "and", "in", "on", "to", "from", "by"]);

/** "HOPE AIRPORT" to "Hope Airport"; short tokens (BC, A, CDA) stay as published. */
export function titleCase(s: string): string {
  return clean(s)
    .split(" ")
    .map((w) => {
      if (SMALL.has(w.toLowerCase())) return w.toLowerCase();
      if (KEEP.has(w)) return w;
      if (w.length === 1) return w;
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(" ");
}

/** A file name part: lower case words joined by hyphens. */
export function slug(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_]+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 48)
      .replace(/^-+|-+$/g, "") || "openidf"
  );
}

/** openidf_<stem>_<format>-<theme>_<YYYY-MM-DD>.png */
export function pictureFileName(stem: string, format: string, theme: string, date: Date, ext = "png"): string {
  const p = (n: number) => String(n).padStart(2, "0");
  const day = `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
  return `openidf_${slug(stem)}_${format}-${theme}_${day}.${ext}`;
}

/** The address without its scheme, for printing on a picture: "mivehchi.app/openidf/station/1108446". */
export function displayUrl(url: string): string {
  const bare = url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  try {
    return decodeURIComponent(bare); // printed text reads "49.25,-123.1", not "49.25%2C-123.1"
  } catch {
    return bare;
  }
}

/** The full address of a page: origin, mount path, path and query. Query keys with null or empty values are left out. */
export function pageUrl(origin: string, basePath: string, path: string, query?: Record<string, string | number | null | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v !== null && v !== undefined && v !== "") q.set(k, String(v));
  const qs = q.toString();
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${origin.replace(/\/$/, "")}${basePath}${p === "/" && basePath ? "" : p}${qs ? `?${qs}` : ""}`;
}

/** Plain text a person can paste with the link. */
export function shareText(title: string, summary: string): string {
  return clean(`${title}. ${summary}`).replace(/\.\.+/g, ".");
}

/** Cut text to a width: ends with "..." when it had to be cut. */
export function ellipsize(s: string, maxW: number, measure: (s: string) => number): string {
  if (measure(s) <= maxW) return s;
  let lo = 0;
  let hi = s.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (measure(`${s.slice(0, mid).trimEnd()}...`) <= maxW) lo = mid;
    else hi = mid - 1;
  }
  return lo <= 0 ? "..." : `${s.slice(0, lo).trimEnd()}...`;
}

/** Break text into lines no wider than maxW. A word longer than a line is broken, never cut off. With maxLines, the last line is ellipsized. */
export function wrapText(s: string, maxW: number, measure: (s: string) => number, maxLines = 99): string[] {
  const words = s.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let line = "";
  const push = (w: string) => {
    // a single word wider than a line (a long address) is broken into pieces that each fit
    let rest = w;
    while (measure(rest) > maxW && rest.length > 1) {
      let n = rest.length - 1;
      while (n > 1 && measure(rest.slice(0, n)) > maxW) n--;
      out.push(rest.slice(0, n));
      rest = rest.slice(n);
    }
    line = rest;
  };
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (measure(next) <= maxW) line = next;
    else {
      if (line) out.push(line);
      line = "";
      push(w);
    }
  }
  if (line) out.push(line);
  if (out.length > maxLines) {
    const kept = out.slice(0, maxLines);
    kept[maxLines - 1] = ellipsize(`${kept[maxLines - 1]} ${out.slice(maxLines).join(" ")}`, maxW, measure);
    return kept;
  }
  return out;
}
