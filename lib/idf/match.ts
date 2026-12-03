// Station lookup by typed text: case-insensitive, accents ignored, partial names and ids.
// Pure, so the picker and its test share one rule.

type Named = { id: string; name: string };

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** The full "NAME (id)" label or the id. Safe to act on while the visitor is still typing. */
const isLabelOrId = (s: Named, q: string) => `${fold(s.name)} (${fold(s.id)})` === q || fold(s.id) === q;
/** Also the bare full name. Only on Enter: mid-typing, "dawson" is the whole name of DAWSON but the start of DAWSON CREEK A. */
const isExact = (s: Named, q: string) => isLabelOrId(s, q) || fold(s.name) === q;

/** The station the text names exactly by its "NAME (id)" label or its id, if any. Used while typing. */
export function exactStation<T extends Named>(stations: readonly T[], text: string): T | undefined {
  const q = fold(text);
  return q === "" ? undefined : stations.find((s) => isLabelOrId(s, q));
}

/** Matches best first: the exact "NAME (id)" label, id or full name, then names or ids that start with the text, then ones that contain it. */
export function matchStations<T extends Named>(stations: readonly T[], text: string, limit = 50): T[] {
  const q = fold(text);
  if (q === "") return [];
  const exact: T[] = [];
  const starts: T[] = [];
  const has: T[] = [];
  for (const s of stations) {
    const name = fold(s.name);
    const id = fold(s.id);
    if (isExact(s, q)) exact.push(s);
    else if (name.startsWith(q) || id.startsWith(q)) starts.push(s);
    else if (name.includes(q) || id.includes(q)) has.push(s);
  }
  return [...exact, ...starts, ...has].slice(0, limit);
}
