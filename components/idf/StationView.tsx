"use client";

// One ECCC station: published curves, depth and intensity tables, record facts, downloads, and links
// back to Stormwatch. Values are ECCC's as published; nothing is refitted. null = not published.
// State in the address: ?view=intensity|depth  &at=<lat>,<lon> (carried from the search).

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Download } from "lucide-react";
import { Block, Gap, ValueTable, download, endSentence } from "@/components/ui";
import { IdfChart, Legend, type ChartSeries } from "@/components/idf/IdfChart";
import { Segmented } from "@/components/shell/Segmented";
import { useIdfStation } from "@/components/useIdf";
import { useSetParams } from "@/components/useQuery";
import { ShareButton } from "@/components/share/ShareButton";
import { useSharePage } from "@/components/share/ShareProvider";
import { buildStationSpec } from "@/lib/share/build/station";
import { titleCase } from "@/lib/share/format";
import { stationIdOk } from "@/lib/idf/data";
import { buildStationCsv } from "@/lib/idf/export";
import { KNOWN_ECCC_DISCREPANCIES } from "@/lib/idf/types";
import { parseAt, formatAt } from "@/lib/geo";
import { BUILD, NOT_DESIGN_VALUE, VERSION, stormwatchBuilderUrl, stormwatchIdfUrl } from "@/lib/suite";

export function StationView({ id }: { id: string }) {
  const sp = useSearchParams();
  const set = useSetParams();
  const view = sp.get("view") === "depth" ? "depth" : "intensity";
  const at = parseAt(sp.get("at"));
  const ok = stationIdOk(id);
  const { load, retry } = useIdfStation(ok ? id : null);
  const back = at ? `/?at=${formatAt(at.lat, at.lon)}` : "/";
  useSharePage(() => {
    if (load.state !== "ok") return { title: `Station ${id}`, summary: `Official ECCC rainfall IDF curves for station ${id}.` };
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
      <div className="oi-page">
        <p className="oi-aside">
          <Link className="oi-link" href={back}>
            Find a place
          </Link>
        </p>
        <h1 className="oi-h1 tnum">Station {id}</h1>
        <div className="mt-4">
          {load.state === "loading" ? (
            <p className="oi-aside">Loading the station file...</p>
          ) : (
            <Gap action={{ label: "Try again", onClick: retry }}>
              This station&apos;s file did not load: {endSentence(load.message)} It may not be one of the stations ECCC publishes, or Stormwatch may be unavailable. No values are shown.
            </Gap>
          )}
        </div>
      </div>
    );
  }

  const { station: st, meta } = load.value;
  const unit = view === "depth" ? "mm" : "mm/h";
  const table = view === "depth" ? st.depth : st.rate;
  const decimals = 1;
  const series: ChartSeries[] = meta.returnPeriods.map((rp, k) => ({
    key: String(rp),
    label: `${rp} y`,
    color: `var(--oi-s${k + 1})`,
    values: meta.durationsMin.map((_, i) => table[i]?.[k] ?? null),
  }));
  const noSubHourly = st.depth.slice(0, 4).every((r) => r === null);
  const note = KNOWN_ECCC_DISCREPANCIES[st.id];
  const withYears = [{ head: "Years", cells: st.years.map((y) => (y === null ? "n/a" : String(y))) }];

  const csv = (metric: "depth" | "intensity") => download(`eccc-idf-${st.id}-${metric}.csv`, buildStationCsv(meta, st, metric, `openidf v${VERSION} (${BUILD})`));

  return (
    <div className="oi-page">
      <p className="oi-aside">
        <Link className="oi-link" href={back}>
          Find a place
        </Link>
      </p>
      <h1 className="oi-h1">
        {st.name} <span className="tnum text-muted">{st.id}</span>
      </h1>
      <p className="oi-lede">
        Official ECCC rainfall IDF curves for this station, as published (version {meta.version}, released {meta.released}).
      </p>
      <p className="oi-notdesign">{NOT_DESIGN_VALUE}</p>
      <div className="mt-3">
        <ShareButton />
      </div>

      <Block
        id="curves"
        title="Curves"
        aside={
          <Segmented
            name="view"
            label="Show intensity or depth"
            value={view}
            options={[
              { value: "intensity", label: "Intensity (mm/h)" },
              { value: "depth", label: "Depth (mm)" },
            ]}
            onChange={(v) => set({ view: v === "intensity" ? null : v })}
          />
        }
      >
        <IdfChart title={`${st.name}: rainfall ${view === "depth" ? "depth" : "intensity"} by duration, one line per return period`} unit={unit} minutes={meta.durationsMin} series={series} decimals={decimals} />
        <Legend items={series.map((s) => ({ label: `${s.label} return period`, color: s.color }))} />
        {noSubHourly && <p className="oi-aside mt-2">ECCC publishes no 5 to 30 minute values for this station, so the lines start at 1 hour.</p>}
        <p className="oi-aside mt-2">Both axes are logarithmic. Source: {meta.source}. Times are durations of rain, not clock times.</p>
      </Block>

      <Block id="depth" title="Rainfall depth (mm)" aside="Years: years of record behind each duration">
        <ValueTable caption={`${st.name} rainfall depth in millimetres by duration and return period`} rowLabels={meta.durations} returnPeriods={meta.returnPeriods} values={st.depth} decimals={decimals} extraCols={withYears} />
      </Block>

      <Block id="intensity" title="Rainfall intensity (mm/h)" aside="95% limits in the table below">
        <ValueTable caption={`${st.name} rainfall intensity in millimetres per hour by duration and return period`} rowLabels={meta.durations} returnPeriods={meta.returnPeriods} values={st.rate} decimals={decimals} />
        <details className="mt-3">
          <summary className="oi-link cursor-pointer text-sm">95% confidence half-width (plus or minus mm/h)</summary>
          <div className="mt-2">
            <ValueTable caption={`${st.name} 95 percent confidence half-width of intensity in millimetres per hour`} rowLabels={meta.durations} returnPeriods={meta.returnPeriods} values={st.ci} decimals={decimals} />
          </div>
        </details>
      </Block>

      <Block id="facts" title="Station facts">
        <dl className="oi-facts tnum">
          <dt>Station id</dt>
          <dd>{st.id}</dd>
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
          <dt>Source file</dt>
          <dd>{st.file}</dd>
          <dt>Licence</dt>
          <dd>{meta.licence}</dd>
        </dl>
        {note && <p className="oi-aside mt-3">{note}</p>}
        {st.warnings.length > 0 && (
          <p className="oi-aside mt-3">
            ECCC lists {st.warnings.length} annual maxima in this record that exceed the 100 year amount for their duration.
          </p>
        )}
      </Block>

      <Block id="links" title="Go further">
        <ul className="oi-prose">
          <li>
            <a className="oi-link" href={stormwatchIdfUrl({ lat: st.lat, lon: st.lon, station: st.id })}>
              This station in Stormwatch
            </a>{" "}
            with its annual maxima and fitted curves.
          </li>
          <li>
            <Link className="oi-link" href={`/design-storm?station=${encodeURIComponent(st.id)}${at ? `&at=${formatAt(at.lat, at.lon)}` : ""}`}>
              Build a design storm from this station
            </Link>{" "}
            (Chicago or alternating block, with an EPA SWMM file).
          </li>
          <li>
            <a className="oi-link" href={stormwatchBuilderUrl(st.id)}>
              Compare with real storms in Stormwatch
            </a>{" "}
            to see how past storms measured against these amounts.
          </li>
          <li>
            <Link className="oi-link" href={`/compare?station=${encodeURIComponent(st.id)}${at ? `&at=${formatAt(at.lat, at.lon)}` : ""}`}>
              Compare this station with a Metro Vancouver zone
            </Link>
            .
          </li>
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="oi-btn" onClick={() => csv("depth")}>
            <Download size={15} aria-hidden /> Depth CSV
          </button>
          <button type="button" className="oi-btn" onClick={() => csv("intensity")}>
            <Download size={15} aria-hidden /> Intensity CSV
          </button>
        </div>
      </Block>
    </div>
  );
}
