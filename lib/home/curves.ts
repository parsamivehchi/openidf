// The curves on the home page and in the home link preview: one real ECCC station, as published.
// Pure geometry, no drawing, so the page (HTML) and the preview (next/og) show the same lines and a
// test can hold both to the station file.
import file from "../../data/home/eccc-1108380.json" with { type: "json" };

export interface HomeCurve {
  years: number;
  /** SVG path through the published points, straight between them. */
  d: string;
  points: [number, number][];
}

export interface HomePicture {
  stationId: string;
  station: string;
  version: string;
  w: number;
  h: number;
  curves: HomeCurve[];
  /** Horizontal guides at round intensities. */
  guides: { y: number; label: string }[];
  /** Two values as published, for the 100-year line. */
  depth24hMm: number;
  rate5minMmH: number;
}

/** Log-log, as IDF curves are drawn: rain intensity (mm/h) down the side, duration along the foot. */
export function homePicture(w: number, h: number, pad: { l: number; r: number; t: number; b: number }): HomePicture {
  const { station, durationsMin, returnPeriods } = file;
  const all = station.rate.flat();
  const lx = (m: number) => Math.log(m);
  const x0 = lx(durationsMin[0]);
  const x1 = lx(durationsMin[durationsMin.length - 1]);
  const hi = Math.log(Math.max(...all) * 1.06);
  const lo = Math.log(Math.min(...all) / 1.06);
  const round = (n: number) => Math.round(n * 10) / 10;
  const x = (m: number) => round(pad.l + ((lx(m) - x0) / (x1 - x0)) * (w - pad.l - pad.r));
  const y = (v: number) => round(pad.t + ((hi - Math.log(v)) / (hi - lo)) * (h - pad.t - pad.b));
  const curves = returnPeriods.map((years, k) => {
    const points = station.rate.map((row, i): [number, number] => [x(durationsMin[i]), y(row[k])]);
    return { years, points, d: points.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]} ${p[1]}`).join(" ") };
  });
  const k100 = returnPeriods.indexOf(100);
  return {
    stationId: station.id,
    station: "Vancouver Sea Island CCG",
    version: file.version,
    w,
    h,
    curves,
    guides: [50, 20, 10, 5].map((v) => ({ y: y(v), label: String(v) })),
    depth24hMm: station.depth[file.durationsMin.indexOf(1440)][k100],
    rate5minMmH: station.rate[file.durationsMin.indexOf(5)][k100],
  };
}

/** The same points as shares (0 to 1) of the plot inside the padding, for a drawing placed in percent. */
export function plotShares(pic: HomePicture, pad: { l: number; r: number; t: number; b: number }) {
  const x = (v: number) => (v - pad.l) / (pic.w - pad.l - pad.r);
  const y = (v: number) => (v - pad.t) / (pic.h - pad.t - pad.b);
  return {
    points: pic.curves.map((c) => c.points.map(([px, py]): [number, number] => [x(px), y(py)])),
    guides: pic.guides.map((g) => ({ label: g.label, y: y(g.y) })),
  };
}
export type PlotShares = ReturnType<typeof plotShares>;
