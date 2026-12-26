// "Did you mean": how near is a mistyped word to a known one. Only known words are ever offered back,
// so nothing from the asked address is put into the page.

/** Edits (add, drop, change, swap of neighbours) between two words. */
export function distance(a: string, b: string): number {
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = prev;
    prev = row;
  }
  return prev[b.length];
}

/** The one known word nearest to this one; null when none is near or two are equally near. */
export function closest(word: string, known: readonly string[]): string | null {
  const max = word.length <= 4 ? 1 : 2;
  let best: string | null = null;
  let score = max + 1;
  let tie = false;
  for (const k of known) {
    const d = distance(word, k);
    if (d < score) [best, score, tie] = [k, d, false];
    else if (d === score && k !== best) tie = true;
  }
  return tie || score > max ? null : best;
}

/** The parts of an address under the app's mount, lower case. A broken escape stays as typed. */
export function parts(pathname: string, base: string): string[] {
  const rest = base && pathname.startsWith(base) ? pathname.slice(base.length) : pathname;
  return rest
    .split("/")
    .filter(Boolean)
    .map((p) => {
      try {
        return decodeURIComponent(p).toLowerCase();
      } catch {
        return p.toLowerCase();
      }
    });
}
