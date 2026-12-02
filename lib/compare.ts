// Side by side: one ECCC station against one GHD zone. ECCC publishes 9 durations (5 min to 24 h),
// GHD gives 11 (5 min to 72 h). The shared rows are found by matching minutes in the data, never by
// position. The ratio is GHD divided by ECCC, so 1.10 means the GHD value is 10 percent higher. It
// is null when either side is null or the ECCC value is zero. Nothing is filled in. Plain module.

export interface Grid {
  minutes: number[];
  returnPeriods: number[];
  /** [duration][return period]; a whole duration may be null; null = not published. */
  values: (null | (number | null)[])[];
}

export interface CompareRow {
  minutes: number;
  eccc: (number | null)[];
  ghd: (number | null)[];
  ratio: (number | null)[];
}

export interface Comparison {
  returnPeriods: number[];
  rows: CompareRow[];
  /** Durations only one side has, in minutes. */
  ecccOnly: number[];
  ghdOnly: number[];
}

export function ratio(ghd: number | null, eccc: number | null): number | null {
  if (ghd === null || eccc === null || eccc === 0) return null;
  return ghd / eccc;
}

export function compareGrids(eccc: Grid, ghd: Grid): Comparison {
  const rps = eccc.returnPeriods.filter((rp) => ghd.returnPeriods.includes(rp));
  const rows: CompareRow[] = [];
  for (let i = 0; i < eccc.minutes.length; i++) {
    const j = ghd.minutes.indexOf(eccc.minutes[i]);
    if (j < 0) continue;
    const pick = (g: Grid, row: number) => rps.map((rp) => g.values[row]?.[g.returnPeriods.indexOf(rp)] ?? null);
    const e = pick(eccc, i);
    const g = pick(ghd, j);
    rows.push({ minutes: eccc.minutes[i], eccc: e, ghd: g, ratio: g.map((v, k) => ratio(v, e[k])) });
  }
  const shared = new Set(rows.map((r) => r.minutes));
  return {
    returnPeriods: rps,
    rows,
    ecccOnly: eccc.minutes.filter((m) => !shared.has(m)),
    ghdOnly: ghd.minutes.filter((m) => !shared.has(m)),
  };
}

export function durationLabel(min: number): string {
  if (min < 60) return `${min} min`;
  return `${min / 60} h`;
}
