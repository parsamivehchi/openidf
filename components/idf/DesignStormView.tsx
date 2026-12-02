"use client";

// Design storm builder. A depth curve (one ECCC station or one GHD zone, at one published return
// period) becomes a hyetograph by the Chicago or alternating block method. Everything on the page is
// computed by lib/design-storm from the source's published depths; nothing is typed in here.
// State in the address: ?station=<id> | ?zone=1..6  &rp=100 &dur=24 (hours) &step=15 (minutes)
//   &method=chicago|block &r=0.4 (Chicago peak position) &curve=published|fit (ECCC only)
//   &scen=moderate|high &hor=midterm|longterm (GHD only)  &at=<lat>,<lon> (carried through).

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Download } from "lucide-react";
import { Block, Gap, download, endSentence } from "@/components/ui";
import { HyetoChart } from "@/components/idf/HyetoChart";
import { Segmented } from "@/components/shell/Segmented";
import { useIdfStation } from "@/components/useIdf";
import { useSetParams } from "@/components/useQuery";
import { stationIdOk } from "@/lib/idf/data";
import { formatAt, parseAt } from "@/lib/geo";
import { HORIZONS, RETURN_PERIODS, SCENARIOS, ZONES, isHorizon, isScenario, isZone, type Horizon, type Scenario } from "@/lib/ghd/ghd-idf";
import { STEPS_MIN, alternatingBlock, chicago, ecccSource, files, ghdSource, type Method, type Storm, type StormSource } from "@/lib/design-storm";
import { CHOW, KEIFER_CHU } from "@/lib/design-storm/references";
import { BUILD, NOT_DESIGN_VALUE, VERSION, stormwatchBuilderUrl, stormwatchIdfUrl } from "@/lib/suite";

const DURATIONS_H = [1, 2, 3, 6, 12, 24, 48, 72];

function pick<T extends number>(raw: string | null, allowed: readonly T[], fallback: T): T {
  const n = Number(raw);
  return (allowed as readonly number[]).includes(n) ? (n as T) : fallback;
}

export function DesignStormView() {
  const sp = useSearchParams();
  const set = useSetParams();
  const [idDraft, setIdDraft] = useState("");
  const at = parseAt(sp.get("at"));
  const atQs = at ? `&at=${formatAt(at.lat, at.lon)}` : "";
  const stationParam = sp.get("station");
  const zoneRaw = sp.get("zone");
  const kind: "eccc" | "ghd" | null = stationParam !== null && stationParam !== "" ? "eccc" : zoneRaw !== null ? "ghd" : null;
  const stationId = kind === "eccc" && stationParam && stationIdOk(stationParam) ? stationParam : null;
  const { load, retry } = useIdfStation(stationId);

  const head = (
    <>
      <h1 className="oi-h1">Design storm builder</h1>
      <p className="oi-lede">
        Turn a rainfall IDF curve into a storm: rain depth in each time step, by the Chicago or the alternating block method. Download it for EPA SWMM. Every depth comes from the published curve you pick; nothing is refitted.
      </p>
      <p className="oi-notdesign">{NOT_DESIGN_VALUE}</p>
    </>
  );

  const chooser = (
    <Block id="source" title="Choose a source">
      <div className="oi-controls">
        <div>
          <span className="oi-label">Metro Vancouver zone (GHD 2025)</span>
          <Segmented name="zonepick" label="GHD rainfall zone" value={"" as string} options={ZONES.map((z) => ({ value: z, label: z }))} onChange={(v) => set({ zone: v, station: null })} />
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const v = idDraft.trim();
            if (v) set({ station: v, zone: null });
          }}
        >
          <label className="oi-label" htmlFor="station-id">
            ECCC station id
          </label>
          <div className="flex gap-2">
            <input id="station-id" className="oi-field tnum" value={idDraft} onChange={(e) => setIdDraft(e.target.value)} placeholder="1113543" inputMode="text" autoComplete="off" spellCheck={false} />
            <button type="submit" className="oi-btn oi-btn-primary">
              Use station
            </button>
          </div>
        </form>
      </div>
      <p className="oi-aside mt-3">
        Not sure of the station id? <Link className="oi-link" href={`/${at ? `?at=${formatAt(at.lat, at.lon)}` : ""}`}>Find the nearest stations to a place</Link>, open one, and use its Design storm link.
      </p>
    </Block>
  );

  if (kind === null) {
    return (
      <div className="oi-page">
        {head}
        {chooser}
      </div>
    );
  }

  if (kind === "eccc") {
    if (!stationId) {
      return (
        <div className="oi-page">
          {head}
          <Gap>That is not a station id. ECCC ids are 3 to 12 letters and digits, for example 1113543.</Gap>
          {chooser}
        </div>
      );
    }
    if (load.state !== "ok") {
      return (
        <div className="oi-page">
          {head}
          {load.state === "loading" ? (
            <p className="oi-aside">Loading station {stationId}...</p>
          ) : (
            <Gap action={{ label: "Try again", onClick: retry }}>Station {stationId} did not load: {endSentence(load.message)} No storm is built without its published values.</Gap>
          )}
        </div>
      );
    }
  }

  const rps = kind === "eccc" && load.state === "ok" ? load.value.meta.returnPeriods : RETURN_PERIODS;
  const rp = pick(sp.get("rp"), rps, 100 as number);
  const scenRaw = sp.get("scen");
  const scen: Scenario | null = isScenario(scenRaw) ? scenRaw : null;
  const horRaw = sp.get("hor");
  const hor: Horizon = isHorizon(horRaw) ? horRaw : "midterm";
  const method: Method = sp.get("method") === "block" ? "alternating-block" : "chicago";
  const rRaw = Number(sp.get("r"));
  const r = sp.get("r") !== null && rRaw >= 0.1 && rRaw <= 0.9 ? rRaw : 0.4;
  const wantFit = sp.get("curve") === "fit";

  let source: StormSource | null = null;
  let sourceError: string | null = null;
  try {
    if (kind === "eccc" && load.state === "ok") source = ecccSource(load.value.meta, load.value.station, rp);
    else if (kind === "ghd") {
      if (!isZone(zoneRaw)) sourceError = "That is not one of the six GHD zones (1 to 6).";
      else source = ghdSource(zoneRaw, rp, { scenario: scen, horizon: scen ? hor : null });
    }
  } catch (e) {
    sourceError = e instanceof Error ? e.message : "The source could not be read.";
  }

  if (!source) {
    return (
      <div className="oi-page">
        {head}
        <Gap>{sourceError ?? "No source."}</Gap>
        {chooser}
      </div>
    );
  }

  const useFit = wantFit && source.fit !== null;
  const curve = useFit ? source.fit! : source.published;
  const curveKind: "published" | "fit" = useFit ? "fit" : "published";
  const durations = DURATIONS_H.filter((h) => h * 60 <= source.published.maxMin + 1e-9 && h * 60 >= source.published.minMin);
  const dur = pick(sp.get("dur"), durations, (durations.includes(24) ? 24 : durations[durations.length - 1]) as number);
  const durMin = dur * 60;
  const steps = STEPS_MIN.filter((s) => durMin % s === 0 && s >= source.published.minMin && durMin / s >= 2);
  const step = pick(sp.get("step"), steps, (steps.includes(15) ? 15 : steps[0]) as number);

  let storm: Storm | null = null;
  let stormError: string | null = null;
  try {
    storm = method === "chicago" ? chicago(curve, durMin, step, r) : alternatingBlock(curve, durMin, step);
  } catch (e) {
    stormError = e instanceof Error ? e.message : "The storm could not be built.";
  }
  const referenceMm = curve.depth(durMin);
  const publishedMm = source.published.depth(durMin);
  const ctx = { source, curveKind, referenceMm, publishedMm, build: `openidf v${VERSION} (${BUILD})` };
  const exact = source.published.minMin <= durMin && source.publishedMinutes.includes(durMin);
  const sum = storm ? storm.steps.reduce((a, s) => a + s.depthMm, 0) : 0;

  const back = kind === "eccc" ? `/station/${encodeURIComponent(source.slug.replace(/^eccc_/, ""))}${at ? `?at=${formatAt(at.lat, at.lon)}` : ""}` : `/metro-vancouver?zone=${zoneRaw}`;

  return (
    <div className="oi-page">
      {head}

      <Block id="source" title={source.label} aside={<Link className="oi-link" href={back}>{kind === "eccc" ? "Station page" : "Zone page"}</Link>}>
        <div className="oi-controls">
          <div>
            <span className="oi-label">Return period</span>
            <Segmented name="rp" label="Return period in years" value={String(rp)} options={rps.map((x) => ({ value: String(x), label: `${x} y` }))} onChange={(v) => set({ rp: v === "100" ? null : v })} />
          </div>
          <div>
            <span className="oi-label">Total duration</span>
            <Segmented name="dur" label="Storm duration in hours" value={String(dur)} options={durations.map((x) => ({ value: String(x), label: `${x} h` }))} onChange={(v) => set({ dur: v === "24" ? null : v })} />
          </div>
          <div>
            <span className="oi-label">Time step</span>
            <Segmented name="step" label="Time step in minutes" value={String(step)} options={steps.map((x) => ({ value: String(x), label: `${x} min` }))} onChange={(v) => set({ step: v === "15" ? null : v })} />
          </div>
          <div>
            <span className="oi-label">Method</span>
            <Segmented
              name="method"
              label="Design storm method"
              value={method === "chicago" ? "chicago" : "block"}
              options={[
                { value: "chicago", label: "Chicago" },
                { value: "block", label: "Alternating block" },
              ]}
              onChange={(v) => set({ method: v === "chicago" ? null : v })}
            />
          </div>
          {method === "chicago" && (
            <div>
              <label className="oi-label" htmlFor="peak-r">
                Peak position <span className="tnum">r = {r.toFixed(2)}</span> (0 = start, 1 = end)
              </label>
              <input id="peak-r" type="range" min={0.1} max={0.9} step={0.05} value={r} onChange={(e) => set({ r: Number(e.target.value) === 0.4 ? null : e.target.value }, { replace: true })} className="w-full" />
            </div>
          )}
          {kind === "eccc" && (
            <div>
              <span className="oi-label">Curve</span>
              <Segmented
                name="curve"
                label="Which ECCC curve"
                value={useFit ? "fit" : "published"}
                options={[
                  { value: "published", label: "Published depths" },
                  ...(source.fit ? [{ value: "fit", label: "Fitted R = A T^B" }] : []),
                ]}
                onChange={(v) => set({ curve: v === "published" ? null : v })}
              />
            </div>
          )}
          {kind === "ghd" && (
            <>
              <div>
                <span className="oi-label">Climate</span>
                <Segmented
                  name="scen"
                  label="GHD climate scenario"
                  value={scen ?? "none"}
                  options={[{ value: "none", label: "Current" }, ...SCENARIOS.map((s) => ({ value: s, label: s }))]}
                  onChange={(v) => set({ scen: v === "none" ? null : v })}
                />
              </div>
              {scen && (
                <div>
                  <span className="oi-label">Horizon</span>
                  <Segmented name="hor" label="GHD horizon" value={hor} options={HORIZONS.map((x) => ({ value: x, label: x }))} onChange={(v) => set({ hor: v === "midterm" ? null : v })} />
                </div>
              )}
              <div>
                <span className="oi-label">Zone</span>
                <Segmented name="zone" label="GHD rainfall zone" value={zoneRaw ?? "1"} options={ZONES.map((z) => ({ value: z, label: z }))} onChange={(v) => set({ zone: v })} />
              </div>
            </>
          )}
        </div>
        {!exact && <p className="oi-aside mt-3">A {dur} h depth is not one of the published durations for this source, so it is read between the published ones in log-log (a straight line on a log-log plot).</p>}
      </Block>

      {stormError || !storm ? (
        <Gap>{stormError ?? "No storm."}</Gap>
      ) : (
        <>
          <Block id="storm" title="Storm" aside={method === "chicago" ? "Chicago (Keifer and Chu, 1957)" : "Alternating block"}>
            <HyetoChart storm={storm} title={`${source.label}: ${rp} year, ${dur} hour ${method === "chicago" ? "Chicago" : "alternating block"} storm, rain depth per ${step} minutes and cumulative depth`} />
            <dl className="oi-facts tnum mt-3">
              <dt>Storm total</dt>
              <dd>{storm.totalMm.toFixed(2)} mm (sum of {storm.steps.length} blocks: {sum.toFixed(2)} mm)</dd>
              <dt>IDF depth for {dur} h</dt>
              <dd>
                {referenceMm.toFixed(2)} mm on the {curveKind === "fit" ? "fitted" : "published"} curve
                {Math.abs(storm.totalMm - referenceMm) <= 0.1 ? ", matched to within 0.1 mm" : ", NOT matched"}
              </dd>
              {curveKind === "fit" && (
                <>
                  <dt>Published depth</dt>
                  <dd>
                    {publishedMm.toFixed(2)} mm: the fitted relation is {((referenceMm / publishedMm - 1) * 100).toFixed(1)} % from it at {dur} h
                    {source.fitMeanPctError !== null ? ` (ECCC gives a mean error of ${source.fitMeanPctError} % for this return period)` : ""}
                  </dd>
                </>
              )}
              <dt>Peak step</dt>
              <dd>
                {storm.peakStep.depthMm.toFixed(2)} mm in {step} min ({storm.peakStep.intensityMmH.toFixed(1)} mm/h), from {(storm.peakStep.startMin / 60).toFixed(2)} h
              </dd>
            </dl>
            {storm.extendedBelowMin && <p className="oi-aside mt-2">Near the peak this Chicago storm needs the curve for durations shorter than the shortest published one ({source.published.minMin} min). The first published slope is carried down there.</p>}
            {curveKind === "published" && <p className="oi-aside mt-2">Between published durations the curve is joined in log-log, so it passes exactly through every published depth.</p>}
          </Block>

          <Block id="table" title="Rain in each step" aside={`${storm.steps.length} steps`}>
            <div className="oi-scroll" tabIndex={0} role="region" aria-label="Rain depth in each step of the design storm" style={{ maxHeight: "24rem" }}>
              <table className="oi-table tnum">
                <caption className="sr-only">Design storm: time, depth, intensity and cumulative depth for each step</caption>
                <thead>
                  <tr>
                    <th scope="col">From (h)</th>
                    <th scope="col">To (h)</th>
                    <th scope="col">Depth (mm)</th>
                    <th scope="col">Intensity (mm/h)</th>
                    <th scope="col">Total so far (mm)</th>
                  </tr>
                </thead>
                <tbody>
                  {storm.steps.map((s) => (
                    <tr key={s.index}>
                      <th scope="row">{(s.startMin / 60).toFixed(2)}</th>
                      <td>{(s.endMin / 60).toFixed(2)}</td>
                      <td className={s.index === storm.peakStep.index ? "is-focus" : undefined}>{s.depthMm.toFixed(2)}</td>
                      <td>{s.intensityMmH.toFixed(1)}</td>
                      <td>{s.cumMm.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Block>

          <Block id="export" title="Download">
            <div className="flex flex-wrap gap-2">
              <button type="button" className="oi-btn" onClick={() => download(files.fileName(storm, ctx, "dat"), files.swmmDat(storm, ctx), "text/plain;charset=utf-8")}>
                <Download size={15} aria-hidden /> SWMM rain file (.dat)
              </button>
              <button type="button" className="oi-btn" onClick={() => download(files.fileName(storm, ctx, "csv"), files.csv(storm, ctx))}>
                <Download size={15} aria-hidden /> CSV
              </button>
              <button type="button" className="oi-btn" onClick={() => download(files.fileName(storm, ctx, "json"), files.json(storm, ctx), "application/json;charset=utf-8")}>
                <Download size={15} aria-hidden /> JSON
              </button>
            </div>
            <p className="oi-aside mt-2">
              SWMM: add the file as a rain gauge time series with a file source, set the rain format to VOLUME and the recording interval to {step} min. The start date, 2000-01-01, is a stand-in because a design storm has no calendar date. Each file starts with its source, method, return period, duration, step, units and build.
            </p>
          </Block>
        </>
      )}

      <Block id="methods" title="How the storm is built">
        <div className="oi-prose">
          <p>
            <strong>Chicago (Keifer and Chu, 1957).</strong> The storm is split at the peak, which sits at r times the duration from the start. Rain before the peak is the IDF curve read backwards from the peak with every duration stretched by 1/r; after the peak it is read forwards, stretched by 1/(1 - r). Each block is a difference of cumulative depths, so the blocks add up to the IDF depth for the whole duration.
          </p>
          <p>
            <strong>Alternating block.</strong> The IDF depth for each multiple of the step is taken from the curve, the differences are the blocks, and the blocks are arranged with the largest in the middle, the next to its right, the next to its left, and so on outward. The largest block is the IDF depth for one step.
          </p>
          <p className="oi-aside">
            References: {KEIFER_CHU.full}{" "}
            <a className="oi-link" href={KEIFER_CHU.url} target="_blank" rel="noreferrer">
              {KEIFER_CHU.url}
            </a>{" "}
            {CHOW.full}
          </p>
          <p>
            <strong>Left out on purpose.</strong> The NRCS (SCS) Type IA and Type II 24 hour storms and the AES (Hogg, 1980) storms are not offered. Their tables of cumulative rain against time must come from the agency&apos;s own publication, and the NRCS handbook chapter fetched for this tool (NEH Part 630, Chapter 4) gives only a table of duration ratios for Type II, not the time distribution, and no table for Type IA. A search for the AES tables found no published copy. Nothing was typed in from memory. See <Link className="oi-link" href="/about#storms">About</Link>.
          </p>
        </div>
      </Block>

      <Block id="links" title="Go further">
        <ul className="oi-prose">
          {kind === "eccc" && (
            <li>
              <a className="oi-link" href={stormwatchIdfUrl({ lat: load.state === "ok" ? load.value.station.lat : null, lon: load.state === "ok" ? load.value.station.lon : null, station: stationId })}>
                This station in Stormwatch
              </a>{" "}
              with its annual maxima and fitted curves.
            </li>
          )}
          <li>
            <a className="oi-link" href={stormwatchBuilderUrl(stationId)}>
              Compare with real storms in Stormwatch
            </a>
            : past storms measured against the published curves.
          </li>
        </ul>
        <p className="oi-aside mt-2">{atQs ? "The place you searched from is carried in this address." : ""}</p>
      </Block>
    </div>
  );
}
