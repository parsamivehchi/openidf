"use client";

// One ECCC station beside one GHD zone, on the durations and return periods both publish, as a chart,
// a side by side table at one return period, and a ratio table. Ratio = GHD divided by ECCC.
// State in the address: ?station=<id>&zone=<1-6>&metric=depth|intensity&rp=<years> (&at= carried).

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Download } from "lucide-react";
import { Block, Gap, PageHead, ValueTable, download, endSentence, num, rpLabel } from "@/components/ui";
import { titleCase } from "@/lib/share/format";
import { Details, ZoneCaveat } from "@/components/Disclosure";
import { IdfChart, Legend } from "@/components/idf/IdfChart";
import { Segmented } from "@/components/shell/Segmented";
import { useIdfIndex, useIdfStation } from "@/components/useIdf";
import { useSetParams } from "@/components/useQuery";
import { useSharePage } from "@/components/share/ShareProvider";
import { buildCompareSpec } from "@/lib/share/build/compare";
import { compareGrids, durationLabel } from "@/lib/compare";
import { formatAt, parseAt } from "@/lib/geo";
import { stationIdOk } from "@/lib/idf/data";
import { nearest } from "@/lib/idf/near";
import { GHD_CITATION, ZONES, currentGrid, isZone, type Metric } from "@/lib/ghd/ghd-idf";
import { BUILD, VERSION } from "@/lib/suite";

function csvField(v: string | number | null): string {
  if (v === null) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function CompareView() {
  const sp = useSearchParams();
  const set = useSetParams();
  const idRaw = sp.get("station");
  const id = idRaw && stationIdOk(idRaw) ? idRaw : null;
  const zone = isZone(sp.get("zone")) ? (sp.get("zone") as string) : "1";
  const metric: Metric = sp.get("metric") === "intensity" ? "intensity" : "depth";
  const at = parseAt(sp.get("at"));
  const { load: idx, retry: retryIdx } = useIdfIndex();
  const { load, retry } = useIdfStation(id);
  const [typed, setTyped] = useState<string | null>(null);
  const unit = metric === "depth" ? "mm" : "mm/h";

  const stations = useMemo(() => (idx.state === "ok" ? idx.value.stations : []), [idx]);
  const nearby = useMemo(() => (at && stations.length ? nearest(stations, at.lat, at.lon, 25, 3) : []), [at, stations]);

  const cmp = useMemo(() => {
    if (load.state !== "ok") return null;
    const { station, meta } = load.value;
    const g = currentGrid(zone, metric);
    return {
      station,
      meta,
      c: compareGrids({ minutes: meta.durationsMin, returnPeriods: meta.returnPeriods, values: metric === "depth" ? station.depth : station.rate }, { minutes: g.minutes, returnPeriods: g.returnPeriods, values: g.values }),
    };
  }, [load, zone, metric]);

  const rpRaw = Number(sp.get("rp"));
  const rps = cmp?.c.returnPeriods ?? [];
  const rp = rps.includes(rpRaw) ? rpRaw : rps.includes(100) ? 100 : (rps[0] ?? 100);
  const k = rps.indexOf(rp);
  // The longest ratio bar fills its half of the column.
  const widest = Math.max(0.01, ...(cmp?.c.rows.map((r) => (r.ratio[k] === null ? 0 : Math.abs(r.ratio[k]! - 1))) ?? []));
  useSharePage(() => ({
    title: cmp ? `${cmp.station.name} beside GHD zone ${zone}` : "Compare an ECCC station with a Metro Vancouver zone",
    summary: cmp ? `${cmp.station.name} (ECCC) and Metro Vancouver zone ${zone} (GHD 2025) side by side at ${rp} years. Not a design value.` : "An ECCC station beside a Metro Vancouver (GHD 2025) zone. Choose a station first.",
    build: cmp ? (url) => buildCompareSpec(cmp.meta, cmp.station, { zone, metric, rp }, url) : undefined,
    pending: !cmp && id !== null && load.state === "loading",
  }));

  function pickStation(text: string) {
    setTyped(text);
    const hit = stations.find((s) => `${s.name} (${s.id})`.toLowerCase() === text.trim().toLowerCase() || s.id.toLowerCase() === text.trim().toLowerCase());
    if (hit) {
      setTyped(null);
      set({ station: hit.id });
    }
  }

  function csv() {
    if (!cmp) return;
    const { station, meta, c } = cmp;
    const lines = [
      `# Source (ECCC): ${meta.source}, version ${meta.version}, released ${meta.released}. Licence: ${meta.licence}`,
      `# Source (GHD): ${GHD_CITATION}`,
      `# Station: ${station.name} (${station.id}); GHD zone ${zone}`,
      `# Units: ${metric === "depth" ? "rainfall depth in mm" : "rainfall intensity in mm/h"}`,
      "# Ratio: GHD value divided by ECCC value. Empty cell: not published on one side or both.",
      `# Build: openidf v${VERSION} (${BUILD})`,
      "# Not a design value: check with a qualified professional.",
      ["Duration", ...c.returnPeriods.flatMap((r) => [`ECCC ${r}-yr ${unit}`, `GHD ${r}-yr ${unit}`, `Ratio ${r}-yr`])].map(csvField).join(","),
      ...c.rows.map((r) => [durationLabel(r.minutes), ...c.returnPeriods.flatMap((_, j) => [r.eccc[j], r.ghd[j], r.ratio[j] === null ? null : r.ratio[j]!.toFixed(3)])].map(csvField).join(",")),
    ];
    download(`compare-${station.id}-zone-${zone}-${metric}.csv`, lines.join("\r\n") + "\r\n");
  }

  return (
    <div className="oi-page">
      <PageHead title="Compare" lede="ECCC station vs GHD zone. A ratio above 1 means GHD is higher." />

      <section aria-label="Choose" className="mt-4">
        <div className="oi-controls">
          <div>
            <label className="oi-label" htmlFor="station">
              ECCC station
            </label>
            <input
              id="station"
              className="oi-field w-[23rem] max-w-full"
              list="station-list"
              autoComplete="off"
              placeholder={idx.state === "loading" ? "Loading stations..." : "Name or id"}
              value={typed ?? (cmp ? `${titleCase(cmp.station.name)} (${cmp.station.id})` : (id ?? ""))}
              onChange={(e) => pickStation(e.target.value)}
              disabled={idx.state !== "ok"}
            />
            <datalist id="station-list">
              {stations.map((s) => (
                <option key={s.id} value={`${s.name} (${s.id})`} />
              ))}
            </datalist>
          </div>
          <div>
            <span className="oi-label">GHD zone</span>
            <Segmented name="zone" label="GHD rainfall zone" value={zone} options={ZONES.map((z) => ({ value: z, label: z }))} onChange={(v) => set({ zone: v === "1" ? null : v })} />
          </div>
          <div>
            <span className="oi-label">Show</span>
            <Segmented name="metric" label="Depth or intensity" value={metric} options={[{ value: "depth", label: "Depth (mm)" }, { value: "intensity", label: "Intensity (mm/h)" }]} onChange={(v) => set({ metric: v === "depth" ? null : v })} />
          </div>
          {cmp && (
            <div>
              <label className="oi-label" htmlFor="rp">
                Return period
              </label>
              <select id="rp" className="oi-field" value={rp} onChange={(e) => set({ rp: e.target.value === "100" ? null : e.target.value })}>
                {rps.map((r) => (
                  <option key={r} value={r}>
                    {rpLabel(r)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        {idx.state === "error" && (
          <div className="mt-3">
            <Gap action={{ label: "Try again", onClick: retryIdx }}>The station list did not load: {endSentence(idx.message)} You can still open a station by its id in the address.</Gap>
          </div>
        )}
        <ZoneCaveat />
        {!id && nearby.length > 0 && (
          <p className="mt-2 text-sm">
            Nearest stations to your place:{" "}
            {nearby.map((n, i) => (
              <span key={n.id}>
                {i > 0 && ", "}
                <button type="button" className="oi-link oi-standalone-link" onClick={() => set({ station: n.id })}>
                  {n.name} ({n.distanceKm.toFixed(0)} km)
                </button>
              </span>
            ))}
          </p>
        )}
      </section>

      {!id && idx.state !== "error" && (
        <div className="mt-4">
          <p className="oi-aside">Choose a station to compare.</p>
          <div className="oi-chip-row !mt-2">
            <Link className="oi-chip" href="/find">
              Find a place
            </Link>
          </div>
        </div>
      )}
      {id && load.state === "loading" && <p className="oi-aside mt-4">Loading the station file...</p>}
      {id && load.state === "error" && (
        <div className="mt-4">
          <Gap action={{ label: "Try again", onClick: retry }}>That station&apos;s file did not load: {endSentence(load.message)} No comparison is shown.</Gap>
        </div>
      )}

      {cmp && (
        <>
          <div className="oi-block oi-cmp">
            <section aria-labelledby="chart">
              <h2 id="chart" className="oi-aside !font-normal">
                {titleCase(cmp.station.name)} and zone {zone}, {rp} year return period
              </h2>
            {(() => {
              const row = cmp.c.rows.find((r) => r.minutes === 1440 && r.ratio[k] !== null) ?? [...cmp.c.rows].reverse().find((r) => r.ratio[k] !== null);
              const ratio = row ? row.ratio[k] : null;
              if (!row || ratio === null) return null;
              const pct = Math.round(Math.abs(ratio - 1) * 100);
              return (
                <p className="oi-headline tnum">
                  {pct < 1 ? "GHD is about equal to ECCC" : `GHD is ${pct}% ${ratio > 1 ? "higher" : "lower"} than ECCC`} at {durationLabel(row.minutes)}, {rp} y
                </p>
              );
            })()}
            <IdfChart
              band
              title={`${metric === "depth" ? "Rainfall depth" : "Rainfall intensity"} by duration: ${titleCase(cmp.station.name)} (ECCC) and GHD zone ${zone}`}
              unit={unit}
              minutes={cmp.c.rows.map((r) => r.minutes)}
              decimals={1}
              series={[
                { key: "eccc", label: "ECCC", color: "var(--accent)", values: cmp.c.rows.map((r) => r.eccc[k]) },
                { key: "ghd", label: "GHD", color: "var(--oi-ref)", dashed: true, values: cmp.c.rows.map((r) => r.ghd[k]) },
              ]}
            />
            <Legend
              items={[
                { label: `ECCC ${cmp.meta.version}`, color: "var(--accent)" },
                { label: `GHD zone ${zone}`, color: "var(--oi-ref)", dashed: true },
              ]}
            />
            <p className="oi-aside mt-2">
              {cmp.c.rows.length > 0 && `Durations both sources publish: ${durationLabel(cmp.c.rows[0].minutes)} to ${durationLabel(cmp.c.rows[cmp.c.rows.length - 1].minutes)}.`}
              {cmp.c.ghdOnly.length > 0 && ` GHD also gives ${cmp.c.ghdOnly.map(durationLabel).join(" and ")}.`}
              {cmp.c.ecccOnly.length > 0 && ` ECCC also gives ${cmp.c.ecccOnly.map(durationLabel).join(" and ")}.`}
            </p>
            </section>
            <section aria-labelledby="side">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
                <h2 id="side" className="oi-block-title !mb-0">
                  Side by side at {rp} years
                </h2>
                <p className="oi-aside">
                  {metric === "depth" ? "Depth" : "Intensity"}, {unit}
                </p>
              </div>
            <div className="oi-scroll" tabIndex={0} role="region" aria-label={`ECCC and GHD values at the ${rp} year return period`}>
              <table className="oi-table tnum">
                <caption className="sr-only">ECCC and GHD values and their ratio at {rp} years</caption>
                <thead>
                  <tr>
                    <th scope="col">Duration</th>
                    <th scope="col">ECCC ({unit})</th>
                    <th scope="col">GHD ({unit})</th>
                    <th scope="col">GHD / ECCC</th>
                  </tr>
                </thead>
                <tbody>
                  {cmp.c.rows.map((r) => (
                    <tr key={r.minutes}>
                      <th scope="row">{durationLabel(r.minutes)}</th>
                      <td className={r.eccc[k] === null ? "is-gap" : undefined}>{num(r.eccc[k], 1)}</td>
                      <td className={r.ghd[k] === null ? "is-gap" : undefined}>{num(r.ghd[k], 2)}</td>
                      <td className={r.ratio[k] === null ? "is-gap" : undefined}>
                        {num(r.ratio[k], 2)}
                        <span className="oi-ratio" aria-hidden>
                          {r.ratio[k] !== null && <i data-low={r.ratio[k]! < 1 ? "" : undefined} style={{ width: `${(Math.abs(r.ratio[k]! - 1) / widest) * 50}%` }} />}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="oi-aside oi-ratio-key">Each bar is the distance from 1: to the right, GHD is higher; to the left, ECCC is.</p>
            </section>
          </div>

          <Block id="ratio" label="All return periods" plain>
            {cmp.c.rows.some((r) => r.ratio.some((x) => x === null) || r.eccc[k] === null || r.ghd[k] === null) && (
              <p className="oi-aside mb-2">n/a means one side, or both, publishes no value there. A ratio is never computed from a missing value.</p>
            )}
            <Details summary="Ratio at all return periods" hint="GHD divided by ECCC" className="!mt-0">
              <ValueTable caption="Ratio of the GHD value to the ECCC value by duration and return period" rowLabels={cmp.c.rows.map((r) => durationLabel(r.minutes))} returnPeriods={cmp.c.returnPeriods} values={cmp.c.rows.map((r) => r.ratio)} decimals={2} focusRp={rp} />
            </Details>
          </Block>

          <Block id="sources" title="Sources">
            <p className="text-sm">
              ECCC {cmp.meta.version} ({cmp.meta.released}), GHD (2025).
            </p>
            <Details summary="Full sources">
              <div className="oi-prose">
                <p>
                  ECCC: {cmp.meta.source}, version {cmp.meta.version}, released {cmp.meta.released}. Licence: {endSentence(cmp.meta.licence)}
                </p>
                <p>{GHD_CITATION}</p>
              </div>
            </Details>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="oi-btn" onClick={csv}>
                <Download size={14} aria-hidden /> Download CSV
              </button>
              <Link className="oi-btn" href={`/station/${encodeURIComponent(cmp.station.id)}${at ? `?at=${formatAt(at.lat, at.lon)}` : ""}`}>
                Station curves
              </Link>
              <Link className="oi-btn" href={`/metro-vancouver?zone=${zone}&metric=${metric}`}>
                Zone {zone} curves
              </Link>
            </div>
          </Block>
        </>
      )}
    </div>
  );
}
