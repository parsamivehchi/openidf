// The line above a table that is wider than the screen. It names the columns still off the right
// edge, read from that table's own headings, so it never promises a return period the table lacks.

export function moreNote(hidden: string[]): string {
  if (hidden.length === 0) return "";
  const years = hidden.map((h) => /^(\d+) y$/.exec(h.trim())?.[1]);
  if (years.some((y) => !y)) return "Scroll for more columns";
  return years.length === 1 ? `Scroll for ${years[0]} y` : `Scroll for ${years[0]} to ${years[years.length - 1]} y`;
}
