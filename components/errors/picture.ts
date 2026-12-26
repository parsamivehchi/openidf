// The drawing on OpenIDF's error pages: six example curves and one point. Not design values.
// Units are the SVG's own: 480 wide, 168 high; x is the duration on a log scale from 5 minutes to 24 hours.

export const START = { x: 224, y: 45.02 };

/** Where each example curve starts (2, 5, 10, 25, 50 and 100 years); every one falls 58 to the right. */
export const CURVES = [78, 67.9, 60.3, 50.2, 42.6, 35];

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
