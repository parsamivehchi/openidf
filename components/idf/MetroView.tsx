"use client";

// Metro Vancouver IDF (GHD 2025): zone by return period by duration, depth or intensity, with the
// GHD climate uplift. Every number comes from lib/ghd/ghd-idf.ts over the verbatim GHD data files.
// State in the address: ?zone=1&metric=depth&rp=100&scen=moderate&hor=midterm (&at= carried through).
// Ported from the IdfView of parsamivehchi/water-mivehchi (src/app/(app)/idf, commit 87297cd): same
// controls and tables, drawn in this app's style.

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Download } from "lucide-react";
import { Block, ValueTable, download, num } from "@/components/ui";
import { IdfChart, Legend, type ChartSeries } from "@/components/idf/IdfChart";
import { Segmented } from "@/components/shell/Segmented";
import { useSetParams } from "@/components/useQuery";
import { durationLabel } from "@/lib/compare";
import {
  AEP_LABELS, DELTA_DURATIONS, DELTA_SOURCE, DURATION_MINUTES, GHD_CITATION, HORIZON_YEARS, IDF_SOURCE, RETURN_PERIODS, ZONES,
  buildCsv, currentGrid, deltaGrid, futureGrid, indexRain,
} from "@/lib/ghd/ghd-idf";
import { ShareButton } from "@/components/share/ShareButton";
import { useSharePage } from "@/components/share/ShareProvider";
import { buildMetroSpec } from "@/lib/share/build/metro";
import { parseMetro } from "@/lib/share/state";
import { BUILD, NOT_DESIGN_VALUE, VERSION } from "@/lib/suite";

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
    <div className="oi-page">
      <h1 className="oi-h1">Metro Vancouver IDF curves</h1>
      <p className="oi-lede">
        Rainfall depth and intensity by duration and return period for the six rainfall zones of the 2025 GHD Metro Vancouver IDF Curve Update, with GHD&apos;s climate change multipliers.
      </p>
      <p className="oi-notdesign">{NOT_DESIGN_VALUE}</p>
      <div className="mt-3">
        <ShareButton />
      </div>

      <Block id="controls" title="Choose">
        <div className="oi-controls">
          <div>
            <span className="oi-label">Zone</span>
            <Segmented name="zone" label="GHD rainfall zone" value={zone} options={ZONES.map((z) => ({ value: z, label: z }))} onChange={(v) => set({ zone: v === "1" ? null : v })} />
          </div>
          <div>
            <span className="oi-label">Show</span>
            <Segmented name="metric" label="Depth or intensity" value={metric} options={[{ value: "depth", label: "Depth (mm)" }, { value: "intensity", label: "Intensity (mm/h)" }]} onChange={(v) => set({ metric: v === "depth" ? null : v })} />
          </div>
          <div>
            <label className="oi-label" htmlFor="rp">
              Return period
            </label>
            <select id="rp" className="oi-field" value={rp ? String(rp) : "all"} onChange={(e) => set({ rp: e.target.value === "all" ? null : e.target.value })}>
              <option value="all">All return periods</option>
              {RETURN_PERIODS.map((r, k) => (
                <option key={r} value={r}>
                  {r} y ({AEP_LABELS[k]} AEP)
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
          <div>
            <label className="oi-label" htmlFor="hor">
              Horizon
            </label>
            <select id="hor" className="oi-field" value={hor} disabled={!scen} onChange={(e) => set({ hor: e.target.value === "midterm" ? null : e.target.value })}>
              <option value="midterm">Mid-term ({HORIZON_YEARS.midterm})</option>
              <option value="longterm">Long-term ({HORIZON_YEARS.longterm})</option>
            </select>
          </div>
        </div>
        {zoneBad && <p className="oi-aside mt-2">Zone &quot;{zoneRaw}&quot; does not exist, so zone 1 is shown. The zones are 1 to 6.</p>}
        <p className="oi-aside mt-3">
          OpenIDF cannot tell which zone a place is in: the zone boundaries are drawn on maps in the GHD report and are not in the data files. Pick the zone from the report&apos;s map.
        </p>
      </Block>

      <Block id="curves" title={`${metricName} curves, zone ${zone}`}>
        <IdfChart title={`Zone ${zone}: ${metricName.toLowerCase()} by duration`} unit={unit} minutes={DURATION_MINUTES} series={series} decimals={2} />
        <Legend items={series.filter((s) => !s.dashed).map((s) => ({ label: s.label, color: s.color })).concat(fut ? [{ label: `Dashed: ${scen} scenario, ${HORIZON_YEARS[hor]}`, color: "var(--text)" }] : [])} />
        <p className="oi-aside mt-2">Both axes are logarithmic. Durations run from 5 minutes to 72 hours.</p>
      </Block>

      <Block id="current" title={`${metricName}, current climate (${unit})`} aside="Mean: weighted-average annual maximum for that duration, in mm">
        <ValueTable
          caption={`Zone ${zone} ${metricName.toLowerCase()} in ${unit}, current climate`}
          rowLabels={rowLabels}
          returnPeriods={RETURN_PERIODS}
          values={cur.values}
          decimals={2}
          focusRp={rp}
          extraCols={[{ head: "Mean (mm)", cells: indexRain(zone).map((m) => num(m, 2)) }]}
        />
        <p className="oi-aside mt-2">Each value is a dimensionless quantile times the mean annual maximum for that duration, as GHD gives them.</p>
      </Block>

      {fut && deltas && (
        <>
          <Block id="future" title={`${metricName}, ${scen} scenario, ${HORIZON_YEARS[hor]} (${unit})`}>
            <ValueTable caption={`Zone ${zone} ${metricName.toLowerCase()} in ${unit}, ${scen} scenario, ${HORIZON_YEARS[hor]}`} rowLabels={rowLabels} returnPeriods={RETURN_PERIODS} values={fut.values} decimals={2} focusRp={rp} />
            <p className="oi-aside mt-2">Current depth times the GHD multiplier below. GHD gives multipliers for 24, 48 and 72 hours; OpenIDF applies the 24 hour one to every shorter duration (OpenIDF&apos;s own rule).</p>
          </Block>
          <Block id="deltas" title="GHD precipitation multipliers" aside={`Zone ${zone}, ${scen}, ${HORIZON_YEARS[hor]}`}>
            <ValueTable caption="GHD precipitation multipliers by delta duration and return period" rowLabels={DELTA_DURATIONS.map((d) => d.replace("hr", " h"))} returnPeriods={RETURN_PERIODS} values={deltas} decimals={2} focusRp={rp} />
            <p className="oi-aside mt-2">{DELTA_SOURCE.description} ({DELTA_SOURCE.pages}). 1.15 means 15 percent more rain.</p>
          </Block>
        </>
      )}
      {!fut && (
        <p className="oi-aside mt-6">
          Choose a climate scenario above to see GHD&apos;s climate-adjusted values and multipliers.
        </p>
      )}

      <Block id="source" title="Source and download">
        <div className="oi-prose">
          <p>{GHD_CITATION}</p>
          <p className="oi-aside">
            IDF values: {IDF_SOURCE.description} ({IDF_SOURCE.pages}).
          </p>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="oi-btn" onClick={csv}>
            <Download size={15} aria-hidden /> Download CSV
          </button>
          <Link className="oi-btn" href={`/compare?zone=${zone}${atQs ? `&${atQs}` : ""}`}>
            Compare with an ECCC station
          </Link>
          <Link className="oi-btn" href={`/design-storm?zone=${zone}${rp ? `&rp=${rp}` : ""}${scen ? `&scen=${scen}&hor=${hor}` : ""}${atQs ? `&${atQs}` : ""}`}>
            Build a design storm
          </Link>
        </div>
      </Block>
    </div>
  );
}
