// What a point on the example drawing reads as. Only the toy needs this, so it is kept out of the still picture's
// module, which Next loads with every page.

const FIRST = Math.log(5);
const LAST = Math.log(1440);

export function duration(x: number): string {
  const minutes = Math.exp(FIRST + ((x - 40) / 420) * (LAST - FIRST));
  if (minutes < 52) return `${Math.max(5, Math.round(minutes / 5) * 5)} min`;
  const h = minutes / 60;
  return `${h < 10 ? Math.round(h * 2) / 2 : Math.round(h)} h`;
}

/** The made-up return period in years at a point of the drawing. */
export const years = (x: number, y: number) => 2 * Math.exp((78 + ((x - 40) / 420) * 58 - y) / 11);

export function read(x: number, y: number) {
  const t = years(x, y);
  const often = t < 1.05;
  const n = t < 10 ? t.toFixed(1) : (t < 1000 ? Math.round(t) : Math.round(t / 1000) * 1000).toLocaleString("en-CA");
  const rare = often ? "every year" : `once in ${n} years`;
  const inside = t >= 2 && t <= 100;
  const at = duration(x);
  const say = inside
    ? `${at}, ${rare}. An ordinary storm. Those have pages.`
    : t < 2
      ? `${at}, ${rare}. That is just weather.`
      : t >= 1000
        ? `${at}, ${rare}. Nobody has a record that long.`
        : `${at}, ${rare}. Too rare to have a page.`;
  return { inside, rare, say };
}
