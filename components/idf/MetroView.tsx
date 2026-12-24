"use client";

// Metro Vancouver IDF (GHD 2025): zone by return period by duration, depth or intensity, with the
// GHD climate uplift. Every number comes from lib/ghd/ghd-idf.ts over the verbatim GHD data files.
// State in the address: ?zone=1&metric=depth&rp=100&scen=moderate&hor=midterm (&at= carried through).
// Ported from the IdfView of parsamivehchi/water-mivehchi (src/app/(app)/idf, commit 87297cd): same
// controls and tables, drawn in this app's style.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download } from "lucide-react";
import { Block, PageHead, ValueTable, download, num, rpLabel } from "@/components/ui";
import { Details, ZoneCaveat } from "@/components/Disclosure";
import { IdfChart, Legend, type ChartSeries } from "@/components/idf/IdfChart";
import { Reading, cellPick, useMarkedColumn } from "@/components/idf/Reading";
import { Segmented } from "@/components/shell/Segmented";
import { useSetParams } from "@/components/useQuery";
import { durationLabel } from "@/lib/compare";
import {
  DELTA_DURATIONS, DELTA_SOURCE, DURATION_MINUTES, GHD_CITATION, HORIZON_YEARS, IDF_SOURCE, RETURN_PERIODS, ZONES,
  buildCsv, currentGrid, deltaGrid, futureGrid, indexRain,
} from "@/lib/ghd/ghd-idf";
import { useSharePage } from "@/components/share/ShareProvider";
import { buildMetroSpec } from "@/lib/share/build/metro";
import { parseMetro } from "@/lib/share/state";
import { BUILD, NOT_DESIGN_VALUE, VERSION } from "@/lib/suite";

const TABLES = ["current", "future"];

export function MetroView() {
  const sp = useSearchParams();
  const set = useSetParams();
  const zoneRaw = sp.get("zone");
  const { zone, zoneBad, metric, rp, scen, hor } = parseMetro((k) => sp.get(k));
  useSharePage(() => ({
    title: `Metro Vancouver zone ${zone}`,
    summary: `GHD (2025) Metro Vancouver rainfall IDF curves for zone ${zone}${scen ? `, ${scen} climate scenario` : ""}. Not a design value.`,
    build: (url) => buildMetroSpec({ zone, metric, rp, scen, hor }, url),
  }));
  const unit = metric === "depth" ? "mm" : "mm/h";
  const metricName = metric === "depth" ? "Rainfall depth" : "Rainfall intensity";

  const cur = currentGrid(zone, metric);
  const fut = scen ? futureGrid(zone, metric, hor, scen) : null;
  const deltas = scen ? deltaGrid(zone, hor, scen) : null;
  const shown = rp ? [rp] : RETURN_PERIODS;
  const rowLabels = cur.durations.map((_, i) => durationLabel(DURATION_MINUTES[i]));
  const colIdx = (r: number) => RETURN_PERIODS.indexOf(r);

  // The one value read large: ?min=<minutes>&yr=<years>, 1 h and 100 years to start. A return period
  // filter decides the years while it is on.
  const found = (list: number[], key: string, usual: number) => {
    const i = list.indexOf(Number(sp.get(key)));
    return i >= 0 ? i : list.indexOf(usual);
  };
  // The address is written once the hand settles (browsers limit how often it may change); until
  // then the choice is held here, and dropped as soon as the address says anything new.
  const addr = sp.toString();
  const [held, setHeld] = useState<{ addr: string; d: number; k: number } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), [addr]);
  const pending = held?.addr === addr ? held : null;
  const d = pending?.d ?? found(DURATION_MINUTES, "min", 60);
  const k = pending?.k ?? (rp ? colIdx(rp) : found(RETURN_PERIODS, "yr", 100));
  const years = RETURN_PERIODS[k];
  function setPick(p: { d: number; k: number }) {
    const next = RETURN_PERIODS[p.k];
    const min = DURATION_MINUTES[p.d] === 60 ? null : String(DURATION_MINUTES[p.d]);
    const write = () => set(rp ? { min, rp: String(next) } : { min, yr: next === 100 ? null : String(next) }, { local: true, replace: true });
    window.clearTimeout(timer.current);
    // Under a filter the drawing itself follows the years, so that change is written at once.
    if (rp && next !== rp) return write();
    setHeld({ addr, ...p });
    timer.current = window.setTimeout(write, 350);
  }
  const read = (fut ?? cur).values[d]?.[k] ?? null;
  const otherMetric = metric === "depth" ? "intensity" : "depth";
  const other = (scen ? futureGrid(zone, otherMetric, hor, scen) : currentGrid(zone, otherMetric)).values[d]?.[k] ?? null;
  const dur = durationLabel(DURATION_MINUTES[d]);
  const now = cur.values[d]?.[k] ?? null;
  const companion = [
    other === null ? "" : otherMetric === "depth" ? `${other.toFixed(2)} mm in ${dur}` : `${other.toFixed(2)} mm/h over ${dur}`,
    scen ? `${scen[0].toUpperCase()}${scen.slice(1)} scenario, ${HORIZON_YEARS[hor]}; current climate ${now === null ? "not published" : `${now.toFixed(2)} ${unit}`}` : "",
  ]
    .filter(Boolean)
    .join(". ");
  const citation = read === null ? "" : `${read.toFixed(2)} ${unit}, ${dur} duration, ${years} year return period, Metro Vancouver zone ${zone}, GHD (2025)${scen ? `, ${scen} climate scenario ${HORIZON_YEARS[hor]}` : ""}. ${scen && DURATION_MINUTES[d] < 1440 ? "OpenIDF applied GHD's 24 hour multiplier (its own rule). " : ""}${NOT_DESIGN_VALUE}`;
  // The chart draws the current lines first, then the scenario's: the point sits on the one read.
  const line = (fut ? shown.length : 0) + shown.indexOf(years);
  const page = useRef<HTMLDivElement | null>(null);
  useMarkedColumn(page, TABLES, RETURN_PERIODS.length, k, `${metric} ${zone} ${scen}`);

  const series: ChartSeries[] = shown.map((r) => ({
    key: `c${r}`,
    label: `${r} y`,
    color: `var(--oi-s${colIdx(r) + 1})`,
    values: cur.values.map((row) => row[colIdx(r)]),
  }));
  if (fut) {
    for (const r of shown) {
      series.push({ key: `f${r}`, label: `${r} y ${scen}`, color: `var(--oi-s${colIdx(r) + 1})`, dashed: true, values: fut.values.map((row) => row[colIdx(r)]) });
    }
  }

  const keep = (k: string) => (sp.get(k) ? `${k}=${sp.get(k)}` : "");
  const atQs = keep("at");

  function csv() {
    const text = buildCsv({ zone, metric, build: `openidf v${VERSION} (${BUILD})`, horizon: scen ? hor : undefined, scenario: scen ?? undefined });
    download(`ghd-idf-zone-${zone}-${metric}${scen ? `-${scen}-${hor}` : ""}.csv`, text);
  }

  return (
    <div
      className="oi-page oi-pickable"
      ref={page}
      onClick={(e) => {
        const p = cellPick(e, TABLES, RETURN_PERIODS.length);
        if (p) setPick(p);
      }}
    >
      <PageHead title="Metro Vancouver" lede="GHD 2025 rainfall curves for six zones." />

      <section aria-label="Choose" className="mt-4">
        <div className="oi-controls">
          <div>
            <span className="oi-label">Zone</span>
            <Segmented name="zone" label="GHD rainfall zone" value={zone} options={ZONES.map((z) => ({ value: z, label: z }))} onChange={(v) => set({ zone: v === "1" ? null : v })} />
          </div>
          <div>
            <span className="oi-label">Show</span>
            <Segmented name="metric" label="Depth or intensity" value={metric} options={[{ value: "depth", label: "Depth (mm)" }, { value: "intensity", label: "Intensity (mm/h)" }]} onChange={(v) => set({ metric: v === "depth" ? null : v })} />
          </div>
        </div>
        <Details summary="More options" hint={`${rp ? `${rp} y` : "All return periods"}, ${scen ? `${scen} climate, ${HORIZON_YEARS[hor]}` : "current climate"}`} defaultOpen={!!(rp || scen)}>
          <div className="oi-selects">
            <div>
              <label className="oi-label" htmlFor="rp">
                Return period
              </label>
              <select id="rp" className="oi-field" value={rp ? String(rp) : "all"} onChange={(e) => set({ rp: e.target.value === "all" ? null : e.target.value })}>
                <option value="all">All return periods</option>
                {RETURN_PERIODS.map((r) => (
                  <option key={r} value={r}>
                    {rpLabel(r)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="oi-label" htmlFor="scen">
                Climate scenario
              </label>
              <select id="scen" className="oi-field" value={scen ?? "none"} onChange={(e) => set({ scen: e.target.value === "none" ? null : e.target.value })}>
                <option value="none">None (current climate)</option>
                <option value="moderate">Moderate</option>
                <option value="high">High</option>
              </select>
            </div>
            {scen && (
              <div className="oi-pick-wide">
                <label className="oi-label" htmlFor="hor">
                  Horizon
                </label>
                <select id="hor" className="oi-field" value={hor} onChange={(e) => set({ hor: e.target.value === "midterm" ? null : e.target.value })}>
                  <option value="midterm">Mid-term ({HORIZON_YEARS.midterm})</option>
                  <option value="longterm">Long-term ({HORIZON_YEARS.longterm})</option>
                </select>
              </div>
            )}
          </div>
          {!scen && <p className="oi-aside mt-2">Pick a climate scenario for adjusted values.</p>}
        </Details>
        {zoneBad && <p className="oi-aside mt-2">Zone &quot;{zoneRaw}&quot; does not exist, so zone 1 is shown. The zones are 1 to 6.</p>}
        <ZoneCaveat />
      </section>

      <section aria-labelledby="curves" className="oi-block oi-lead">
        <div>
          <h2 id="curves" className="oi-block-title">
            {metricName} curves, zone {zone}
          </h2>
          <IdfChart title={`Zone ${zone}: ${metricName.toLowerCase()} by duration`} unit={unit} minutes={DURATION_MINUTES} series={series} decimals={2} pick={{ d, k: line }} floor={fut ? shown.length : 0} onPick={(p) => setPick({ d: p.d, k: colIdx(shown[p.k % shown.length]) })} />
          {fut && <Legend items={[{ label: "Solid: current climate", color: "var(--muted)" }, { label: `Dashed: ${scen} scenario, ${HORIZON_YEARS[hor]}`, color: "var(--muted)", dashed: true }]} />}
          <p className="oi-aside mt-2">Log-log axes, 5 min to 72 h.</p>
        </div>
        <div className="oi-rail">
          <Reading id="mv" minutes={DURATION_MINUTES} returnPeriods={RETURN_PERIODS} d={d} k={k} value={read} decimals={2} unit={unit} companion={companion} citation={citation} onPick={setPick} />
          <p className="oi-aside">
            GHD (2025), zone {zone}. {scen ? "Up to 24 hours OpenIDF applies the 24 hour climate multiplier: its own rule. " : ""}
            {NOT_DESIGN_VALUE}
          </p>
        </div>
      </section>

      <Block id="current" title={`${metricName}, current climate (${unit})`}>
        <ValueTable
          caption={`Zone ${zone} ${metricName.toLowerCase()} in ${unit}, current climate`}
          rowLabels={rowLabels}
          returnPeriods={RETURN_PERIODS}
          values={cur.values}
          decimals={2}
          focusRow={d}
          focusRp={years}
          extraCols={[{ head: "Mean (mm)", cells: indexRain(zone).map((m) => num(m, 2)) }]}
        />
        <p className="oi-aside mt-2">Mean is the weighted-average annual maximum for that duration. Each value is GHD&apos;s quantile times that mean.</p>
      </Block>

      {fut && deltas && (
        <>
          <Block id="future" title={`${metricName}, ${scen} scenario, ${HORIZON_YEARS[hor]} (${unit})`}>
            <ValueTable caption={`Zone ${zone} ${metricName.toLowerCase()} in ${unit}, ${scen} scenario, ${HORIZON_YEARS[hor]}`} rowLabels={rowLabels} returnPeriods={RETURN_PERIODS} values={fut.values} decimals={2} focusRow={d} focusRp={years} />
            <p className="oi-aside mt-2">Current depth times the GHD multiplier below. GHD gives multipliers for 24, 48 and 72 hours; OpenIDF applies the 24 hour one to every shorter duration (OpenIDF&apos;s own rule).</p>
          </Block>
          <Block id="deltas" title="GHD precipitation multipliers" aside={`Zone ${zone}, ${scen}, ${HORIZON_YEARS[hor]}`}>
            <ValueTable caption="GHD precipitation multipliers by delta duration and return period" rowLabels={DELTA_DURATIONS.map((d) => d.replace("hr", " h"))} returnPeriods={RETURN_PERIODS} values={deltas} decimals={2} focusRp={rp} />
            <p className="oi-aside mt-2">{DELTA_SOURCE.description} ({DELTA_SOURCE.pages}). 1.15 means 15 percent more rain.</p>
          </Block>
        </>
      )}
      <Block id="source" title="Source">
        <p className="text-sm">GHD (2025), Metro Vancouver IDF Curve Update.</p>
        <Details summary="Full citation">
          <div className="oi-prose">
            <p>{GHD_CITATION}</p>
            <p className="oi-aside">
              IDF values: {IDF_SOURCE.description} ({IDF_SOURCE.pages}).
            </p>
          </div>
        </Details>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="oi-btn" onClick={csv}>
            <Download size={14} aria-hidden /> Download CSV
          </button>
          <Link className="oi-btn" href={`/compare?zone=${zone}${atQs ? `&${atQs}` : ""}`}>
            Compare with a station
          </Link>
          <Link className="oi-btn" href={`/design-storm?zone=${zone}${rp ? `&rp=${rp}` : ""}${scen ? `&scen=${scen}&hor=${hor}` : ""}${atQs ? `&${atQs}` : ""}`}>
            Design storm
          </Link>
        </div>
      </Block>
    </div>
  );
}
