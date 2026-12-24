"use client";

// One ECCC station: published curves, depth and intensity tables, record facts, downloads, and links
// back to Stormwatch. Values are ECCC's as published; nothing is refitted. null = not published.
// State in the address: ?view=intensity|depth  &at=<lat>,<lon> (carried from the search).

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ChevronLeft, Download } from "lucide-react";
import { Block, Gap, PageHead, download, endSentence } from "@/components/ui";
import { StationTables } from "@/components/idf/StationTables";
import { Details } from "@/components/Disclosure";
import { IdfChart, type ChartSeries } from "@/components/idf/IdfChart";
import { Slider } from "@/components/Slider";
import { durationLabel } from "@/lib/compare";
import { Segmented } from "@/components/shell/Segmented";
import { useIdfStation } from "@/components/useIdf";
import { useSetParams } from "@/components/useQuery";
import { useSharePage } from "@/components/share/ShareProvider";
import { buildStationSpec } from "@/lib/share/build/station";
import { titleCase } from "@/lib/share/format";
import { stationIdOk } from "@/lib/idf/data";
import { buildStationCsv } from "@/lib/idf/export";
import type { IdfMeta, IdfStation } from "@/lib/idf/types";
import { parseAt, formatAt } from "@/lib/geo";
import { BUILD, NOT_DESIGN_VALUE, VERSION, stormwatchBuilderUrl, stormwatchIdfUrl } from "@/lib/suite";

/**
 * `name`, `initial`, `crumbs` and `after` come from the server: the heading before the station file is in,
 * the station file itself (null when the server could not read it), the breadcrumb and the nearby links.
 */
export function StationView({ id, name, initial, crumbs, after }: { id: string; name?: string; initial: { station: IdfStation; meta: IdfMeta } | null; crumbs?: React.ReactNode; after?: React.ReactNode }) {
  const sp = useSearchParams();
  const set = useSetParams();
  const view = sp.get("view") === "depth" ? "depth" : "intensity";
  const at = parseAt(sp.get("at"));
  const ok = stationIdOk(id);
  const { load, retry } = useIdfStation(ok ? id : null, initial);
  const back = at ? `/find?at=${formatAt(at.lat, at.lon)}` : "/find";
  // The one published value the readout, the chart and the tables show: 1 h, 100 years to start.
  const [picked, setPicked] = useState<{ d: number; k: number } | null>(null);
  useSharePage(() => {
    if (load.state !== "ok") return { title: `Station ${id}`, summary: `Official ECCC rainfall IDF curves for station ${id}.`, pending: ok && load.state === "loading" };
    const { station: st, meta } = load.value;
    return {
      title: `${titleCase(st.name)}, ${st.prov}`,
      summary: `Official ECCC rainfall IDF curves and depth table for ${titleCase(st.name)} (station ${st.id}), as published in version ${meta.version}. Not a design value.`,
      build: (url) => buildStationSpec(meta, st, view, url),
    };
  });

  if (!ok) {
    return (
      <div className="oi-page">
        <h1 className="oi-h1">Station</h1>
        <div className="mt-4">
          <Gap>That is not a station id. ECCC ids are 3 to 12 letters and digits, for example 1108380.</Gap>
        </div>
      </div>
    );
  }

  if (load.state !== "ok") {
    return (
      <div className={load.state === "loading" ? "oi-page oi-pending" : "oi-page"}>
        <Link className="oi-back" href={back}>
          <ChevronLeft size={14} aria-hidden /> Place
        </Link>
        {crumbs}
        <h1 className="oi-h1 tnum">{name ?? `Station ${id}`}</h1>
        <div className="mt-4">
          {load.state === "loading" ? (
            <p className="oi-aside" role="status">
              This station&apos;s file has not been read yet, so no values are shown. Reading it now...
            </p>
          ) : (
            <Gap action={{ label: "Try again", onClick: retry }}>
              This station&apos;s file did not load: {endSentence(load.message)} It may not be one of the stations ECCC publishes, or Stormwatch may be unavailable. No values are shown.
            </Gap>
          )}
        </div>
        {after}
      </div>
    );
  }

  const { station: st, meta } = load.value;
  const unit = view === "depth" ? "mm" : "mm/h";
  const table = view === "depth" ? st.depth : st.rate;
  const series: ChartSeries[] = meta.returnPeriods.map((rp, k) => ({
    key: String(rp),
    label: `${rp} y`,
    color: `var(--oi-s${k + 1})`,
    values: meta.durationsMin.map((_, i) => table[i]?.[k] ?? null),
  }));
  const noSubHourly = st.depth.slice(0, 4).every((r) => r === null);
  const d = picked?.d ?? Math.max(0, meta.durationsMin.indexOf(60));
  const k = picked?.k ?? Math.max(0, meta.returnPeriods.indexOf(100));
  const rp = meta.returnPeriods[k];
  const dur = durationLabel(meta.durationsMin[d]);
  const value = table[d]?.[k] ?? null;
  const other = (view === "depth" ? st.rate : st.depth)[d]?.[k] ?? null;
  const spoken = `${dur}, ${rp} years: ${value === null ? "not published" : `${value.toFixed(1)} ${unit}`}`;
  const csv = (metric: "depth" | "intensity") => download(`eccc-idf-${st.id}-${metric}.csv`, buildStationCsv(meta, st, metric, `openidf v${VERSION} (${BUILD})`));

  const years = st.firstYear !== null && st.lastYear !== null ? `${st.firstYear} to ${st.lastYear}` : null;

  return (
    <div className="oi-page">
      {at && (
        <Link className="oi-back" href={back}>
          <ChevronLeft size={14} aria-hidden /> Place
        </Link>
      )}
      {crumbs}
      <PageHead
        title={titleCase(st.name)}
        tag={st.id}
        lede={`ECCC curves, version ${meta.version}, released ${meta.released}.`}
        action={
          <Link className="oi-btn oi-btn-primary" href={`/design-storm?station=${encodeURIComponent(st.id)}${at ? `&at=${formatAt(at.lat, at.lon)}` : ""}`}>
            Build design storm
          </Link>
        }
      />

      <section aria-label="Curves" className="oi-block oi-lead">
        <div>
          <Segmented
            name="view"
            label="Show intensity or depth"
            value={view}
            options={[
              { value: "intensity", label: "Intensity (mm/h)" },
              { value: "depth", label: "Depth (mm)" },
            ]}
            onChange={(v) => set({ view: v === "intensity" ? null : v }, { local: true })}
          />
          <div className="mt-4">
            <IdfChart title={`${st.name}: rainfall ${view === "depth" ? "depth" : "intensity"} by duration, one line per return period`} unit={unit} minutes={meta.durationsMin} series={series} decimals={1} pick={{ d, k }} onPick={setPicked} />
          </div>
          {noSubHourly && <p className="oi-aside mt-2">ECCC publishes no 5 to 30 minute values for this station, so the lines start at 1 hour.</p>}
          <p className="oi-aside mt-2">Log-log axes. Source: ECCC Engineering Climate Datasets.</p>
        </div>
        <div className="oi-rail">
          <div>
            <p className="oi-read-what">
              {dur}, {rp} year return period
            </p>
            <p className="oi-read-value" data-gap={value === null ? "" : undefined}>
              {value === null ? "Not published" : value.toFixed(1)}
              {value !== null && <small>{unit}</small>}
            </p>
            <p className="oi-read-what">{other === null ? "" : view === "depth" ? `${other.toFixed(1)} mm/h over ${dur}` : `${other.toFixed(1)} mm in ${dur}`}</p>
          </div>
          <div className="oi-group">
            <Slider id="st-d" name="Duration" max={meta.durationsMin.length - 1} value={d} text={dur} spoken={spoken} ticks={[durationLabel(meta.durationsMin[0]), "1 h", durationLabel(meta.durationsMin[meta.durationsMin.length - 1])]} onChange={(v) => setPicked({ d: v, k })} />
            <Slider id="st-k" name="Return period" max={meta.returnPeriods.length - 1} value={k} text={`${rp} years`} spoken={spoken} ticks={[`${meta.returnPeriods[0]} y`, "25 y", `${meta.returnPeriods[meta.returnPeriods.length - 1]} y`]} onChange={(v) => setPicked({ d, k: v })} />
          </div>
          <p className="oi-aside">
            Published value{st.method ? `, ${st.method}` : ""}
            {years ? `, ${years}` : ""}. {NOT_DESIGN_VALUE}
          </p>
        </div>
      </section>

      <StationTables station={st} meta={meta} first={view} pick={{ d, k }} />

      <Block id="facts" label="Station facts">
        <Details className="!mt-0" summary="Station facts" hint={[st.prov, st.elevationM === null ? null : `${st.elevationM} m`, years].filter(Boolean).join(", ")}>
          <dl className="oi-facts tnum">
            <dt>Province</dt>
            <dd>{st.prov}</dd>
            <dt>Position</dt>
            <dd>
              {st.lat}, {st.lon} (whole minutes: about 1 to 2 km)
            </dd>
            <dt>Elevation</dt>
            <dd>{st.elevationM === null ? "not published" : `${st.elevationM} m`}</dd>
            <dt>Record</dt>
            <dd>
              {st.firstYear ?? "n/a"} to {st.lastYear ?? "n/a"}, {st.nYears ?? "n/a"} years
            </dd>
            <dt>Fitting method</dt>
            <dd>{st.method ?? "not published"}</dd>
            <dt>Dataset</dt>
            <dd>{meta.source}. Times are durations of rain, not clock times.</dd>
            <dt>Source file</dt>
            <dd>{st.file}</dd>
            <dt>Licence</dt>
            <dd>{meta.licence}</dd>
          </dl>
        </Details>
      </Block>

      <section aria-label="Next" className="oi-block">
        <div className="oi-chip-row !mt-0">
          <Link className="oi-chip" href={`/compare?station=${encodeURIComponent(st.id)}${at ? `&at=${formatAt(at.lat, at.lon)}` : ""}`}>
            Compare
          </Link>
          <a className="oi-chip" href={stormwatchIdfUrl({ lat: st.lat, lon: st.lon, station: st.id })}>
            Stormwatch
          </a>
          <a className="oi-chip" href={stormwatchBuilderUrl(st.id)}>
            Real storms
          </a>
        </div>
        <div className="oi-chip-row">
          <button type="button" className="oi-chip" onClick={() => csv("depth")}>
            <Download size={14} aria-hidden /> Depth CSV
          </button>
          <button type="button" className="oi-chip" onClick={() => csv("intensity")}>
            <Download size={14} aria-hidden /> Intensity CSV
          </button>
        </div>
      </section>
      {after}
    </div>
  );
}
