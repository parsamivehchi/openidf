"use client";

// Design storm builder. A depth curve (one ECCC station or one GHD zone, at one published return
// period) becomes a hyetograph by the Chicago or alternating block method. Everything on the page is
// computed by lib/design-storm from the source's published depths; nothing is typed in here.
// State in the address: ?station=<id> | ?zone=1..6  &rp=100 &dur=24 (hours) &step=15 (minutes)
//   &method=chicago|block &r=0.4 (Chicago peak position) &curve=published|fit (ECCC only)
//   &scen=moderate|high &hor=midterm|longterm (GHD only)  &at=<lat>,<lon> (carried through).

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { Block, Gap, PageHead, download, endSentence, rpOptions } from "@/components/ui";
import { Details } from "@/components/Disclosure";
import { HyetoChart } from "@/components/idf/HyetoChart";
import { Segmented } from "@/components/shell/Segmented";
import { useIdfIndex, useIdfStation } from "@/components/useIdf";
import { useSetParams } from "@/components/useQuery";
import { useSharePage } from "@/components/share/ShareProvider";
import { buildStormSpec } from "@/lib/share/build/storm";
import { stationIdOk } from "@/lib/idf/data";
import { exactStation, matchStations } from "@/lib/idf/match";
import { formatAt, parseAt } from "@/lib/geo";
import { HORIZONS, RETURN_PERIODS, SCENARIOS, ZONES } from "@/lib/ghd/ghd-idf";
import { files } from "@/lib/design-storm";
import { CLIMATE_NOTE, REVERSAL_NOTE, hm, reversalNote, NOMINAL_START } from "@/lib/design-storm/export";
import { horizonLabel, scenarioLabel } from "@/lib/design-storm/sources";
import { titleCase } from "@/lib/share/format";
import { resolveStorm } from "@/lib/design-storm/resolve";
import { CHOW, KEIFER_CHU } from "@/lib/design-storm/references";
import { BUILD, VERSION, stormwatchBuilderUrl, stormwatchIdfUrl } from "@/lib/suite";

/** One labelled select: the same control for every list of numbers, so seven return periods never wrap. */
function Pick({ id, label, value, options, onChange, hint, wide }: { wide?: boolean; id: string; label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; hint?: string }) {
  return (
    <div className={wide ? "oi-pick-wide" : undefined}>
      <label className="oi-label" htmlFor={id}>
        {label}
      </label>
      <select id={id} className="oi-field tnum" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {hint && <p className="oi-aside mt-1">{hint}</p>}
    </div>
  );
}

/** Copies one value to the clipboard and says so. Quiet when the browser refuses. */
function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="oi-btn"
      aria-label={label}
      onClick={() => {
        try {
          void navigator.clipboard.writeText(text).then(
            () => {
              setDone(true);
              setTimeout(() => setDone(false), 1500);
            },
            () => {},
          );
        } catch {
          /* clipboard not available */
        }
      }}
    >
      {done ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />} {done ? "Copied" : "Copy"}
    </button>
  );
}

/** The source choice: a station by name or id (the same list Compare uses), or a Metro Vancouver zone. */
function SourceChooser({ atQuery }: { atQuery: string }) {
  const set = useSetParams();
  const { load: idx } = useIdfIndex();
  const [typed, setTyped] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const stations = useMemo(() => (idx.state === "ok" ? idx.value.stations : []), [idx]);

  /** While typing, only an exact label or id selects (a datalist pick); Enter takes the first partial match. */
  function choose(text: string, partial = false) {
    const hit = partial ? matchStations(stations, text, 1)[0] : exactStation(stations, text);
    if (hit) {
      setMsg(null);
      set({ station: hit.id, zone: null });
      return true;
    }
    return false;
  }

  return (
    <Block id="source" title="Source">
      <div className="oi-controls">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const v = typed.trim();
            if (v === "") return;
            if (choose(v, true)) return;
            if (idx.state !== "ok" && stationIdOk(v)) {
              set({ station: v, zone: null });
              return;
            }
            setMsg("No station matches.");
          }}
        >
          <label className="oi-label" htmlFor="station-pick">
            Station
          </label>
          <input
            id="station-pick"
            className="oi-field w-72 max-w-full"
            list="storm-station-list"
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setMsg(null);
              choose(e.target.value);
            }}
            placeholder={idx.state === "loading" ? "Loading stations..." : "Type a name, e.g. Hope"}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
          />
          <datalist id="storm-station-list">
            {stations.map((s) => (
              <option key={s.id} value={`${s.name} (${s.id})`} />
            ))}
          </datalist>
        </form>
        <div>
          <span className="oi-label">Metro Vancouver zone</span>
          <Segmented name="zonepick" label="GHD rainfall zone" value={"" as string} options={ZONES.map((z) => ({ value: z, label: z }))} onChange={(v) => set({ zone: v, station: null })} />
        </div>
      </div>
      {msg && (
        <p className="oi-aside mt-2" role="status">
          {msg}
        </p>
      )}
      <div className="oi-chip-row">
        <Link className="oi-chip" href={`/${atQuery}`}>
          Find a station
        </Link>
      </div>
    </Block>
  );
}

export function DesignStormView() {
  const sp = useSearchParams();
  const set = useSetParams();
  const at = parseAt(sp.get("at"));
  const stationParam = sp.get("station");
  const zoneRaw = sp.get("zone");
  const kind: "eccc" | "ghd" | null = stationParam !== null && stationParam !== "" ? "eccc" : zoneRaw !== null ? "ghd" : null;
  const stationId = kind === "eccc" && stationParam && stationIdOk(stationParam) ? stationParam : null;
  const { load, retry } = useIdfStation(stationId);

  useSharePage(() => {
    const base = { title: "Design storm builder", summary: "Build a Chicago or alternating block design storm from an ECCC station or a Metro Vancouver zone." };
    if (kind === "eccc" && stationId && load.state === "loading") return { ...base, pending: true };
    if (kind === null || (kind === "eccc" && (!stationId || load.state !== "ok"))) return base;
    const c = resolveStorm((k) => sp.get(k), kind, zoneRaw, kind === "eccc" && load.state === "ok" ? load.value : null);
    if (!c.source || !c.storm) return base;
    const { source, storm } = c;
    const meta = kind === "eccc" && load.state === "ok" ? load.value : null;
    return {
      title: `${source.label}: ${c.rp} year, ${c.dur} hour design storm`,
      summary: `A ${c.method === "chicago" ? "Chicago" : "alternating block"} design storm from ${source.label}: ${storm.totalMm.toFixed(2)} mm in ${c.dur} hours. Not a design value.`,
      build: (url: string) => buildStormSpec({ source, storm, curveKind: c.curveKind, referenceMm: c.referenceMm, rp: c.rp, dur: c.dur, step: c.step, meta: meta?.meta ?? null, file: meta?.station.file ?? null }, url),
    };
  });

  const head = <PageHead title="Design storm" lede="Build a design storm from a published IDF curve." />;

  const chooser = <SourceChooser atQuery={at ? `?at=${formatAt(at.lat, at.lon)}` : ""} />;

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

  const ch = resolveStorm((k) => sp.get(k), kind, zoneRaw, kind === "eccc" && load.state === "ok" ? load.value : null);
  const { source, sourceError, rp, scen, hor, method, r, curveKind, durations, dur, steps, step, storm, stormError, referenceMm, publishedMm, exact, sum } = ch;
  const rps = kind === "eccc" && load.state === "ok" ? load.value.meta.returnPeriods : RETURN_PERIODS;

  if (!source) {
    return (
      <div className="oi-page">
        {head}
        <Gap>{sourceError ?? "No source."}</Gap>
        {chooser}
      </div>
    );
  }

  const ctx = { source, curveKind, referenceMm, publishedMm, build: `openidf v${VERSION} (${BUILD})` };
  const useFit = curveKind === "fit";

  const blockTitle =
    kind === "eccc" && load.state === "ok" ? (
      <>
        {titleCase(load.value.station.name)} <span className="tnum text-muted">({stationId})</span>
      </>
    ) : (
      source.label
    );
  const revNote = storm ? reversalNote(storm, source, curveKind) : null;
  const gauge = files.swmmStation(source.slug);
  const startText = `${NOMINAL_START.year}-${String(NOMINAL_START.month).padStart(2, "0")}-${String(NOMINAL_START.day).padStart(2, "0")} ${String(NOMINAL_START.hour).padStart(2, "0")}:${String(NOMINAL_START.minute).padStart(2, "0")}`;

  const back = kind === "eccc" ? `/station/${encodeURIComponent(source.slug.replace(/^eccc_/, ""))}${at ? `?at=${formatAt(at.lat, at.lon)}` : ""}` : `/metro-vancouver?zone=${zoneRaw}`;

  return (
    <div className="oi-page">
      {head}

      <Block id="source" title={blockTitle} aside={<Link className="oi-link oi-standalone-link" href={back}>{kind === "eccc" ? "View station" : "View zone"}</Link>}>
        {kind === "ghd" && (
          <Details summary={`GHD zone ${zoneRaw ?? "1"}, change`} className="!mt-0 mb-3">
            <Segmented name="zone" label="GHD rainfall zone" value={zoneRaw ?? "1"} options={ZONES.map((z) => ({ value: z, label: z }))} onChange={(v) => set({ zone: v })} />
          </Details>
        )}
        <div className="oi-selects">
          <Pick id="rp" label="Return period" value={String(rp)} options={rpOptions(rps)} wide onChange={(v) => set({ rp: v === "100" ? null : v })} />
          <Pick id="dur" label="Total duration" value={String(dur)} options={durations.map((x) => ({ value: String(x), label: `${x} h` }))} onChange={(v) => set({ dur: v === "24" ? null : v })} />
          <Pick id="step" label="Time step" value={String(step)} options={steps.map((x) => ({ value: String(x), label: `${x} min` }))} onChange={(v) => set({ step: v === "15" ? null : v })} hint="Shorter step, sharper peak." />
        </div>
        <div className="oi-controls oi-controls-top mt-3">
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
                Peak at <span className="tnum">{Math.round(r * 100)}%</span> of duration (r = <span className="tnum">{r.toFixed(2)}</span>)
              </label>
              <input
                id="peak-r"
                type="range"
                min={0.1}
                max={0.9}
                step={0.05}
                value={r}
                aria-valuetext={`Peak at ${Math.round(r * 100)}% of duration (r = ${r.toFixed(2)})`}
                onChange={(e) => set({ r: Number(e.target.value) === 0.4 ? null : e.target.value }, { replace: true })}
                className="oi-range"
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
                  options={[{ value: "none", label: "Current" }, ...SCENARIOS.map((s) => ({ value: s, label: scenarioLabel(s) }))]}
                  onChange={(v) => set({ scen: v === "none" ? null : v })}
                />
              </div>
              {scen && (
                <div>
                  <span className="oi-label">Horizon</span>
                  <Segmented name="hor" label="GHD horizon" value={hor} options={HORIZONS.map((x) => ({ value: x, label: horizonLabel(x) }))} onChange={(v) => set({ hor: v === "midterm" ? null : v })} />
                </div>
              )}
            </>
          )}
        </div>
        {kind === "ghd" && scen && <p className="oi-aside mt-2">{CLIMATE_NOTE}</p>}
        {kind === "eccc" && source.fit && (
          <Details summary="More options" hint={useFit ? "Fitted curve" : "Published depths"} defaultOpen={useFit}>
            <span className="oi-label">Curve</span>
            <Segmented
              name="curve"
              label="Which ECCC curve"
              value={useFit ? "fit" : "published"}
              options={[
                { value: "published", label: "Published depths" },
                { value: "fit", label: "Fitted R = A T^B" },
              ]}
              onChange={(v) => set({ curve: v === "published" ? null : v })}
            />
          </Details>
        )}
        {!exact && <p className="oi-aside mt-3">{dur} h is not a published duration for this source, so it is read between the published ones in log-log.</p>}
      </Block>

      {stormError || !storm ? (
        <Gap>{stormError ?? "No storm."}</Gap>
      ) : (
        <>
          <Block id="storm" title="Storm" aside={method === "chicago" ? "Chicago (Keifer and Chu, 1957)" : "Alternating block"}>
            <HyetoChart storm={storm} title={`${source.label}: ${rp} year, ${dur} hour ${method === "chicago" ? "Chicago" : "alternating block"} storm, rain depth per ${step} minutes and cumulative depth`} />
            {revNote && (
              <p className="oi-aside mt-2">
                {REVERSAL_NOTE}
                {source.fit && (
                  <>
                    {" "}Use{" "}
                    <button type="button" className="oi-link-btn" onClick={() => set({ curve: "fit" })}>
                      Fitted
                    </button>{" "}
                    for a smooth storm.
                  </>
                )}
              </p>
            )}
            <dl className="oi-stats tnum">
              <div className="oi-stat">
                <dt>Total</dt>
                <dd>{storm.totalMm.toFixed(2)} mm</dd>
              </div>
              <div className="oi-stat">
                <dt>Peak intensity</dt>
                <dd>
                  {storm.peakStep.intensityMmH.toFixed(1)} mm/h{" "}
                  <small>
                    {storm.peakStep.depthMm.toFixed(2)} mm in {step} min, at {hm(storm.peakStep.startMin)}
                  </small>
                </dd>
              </div>
              <div className="oi-stat">
                <dt>IDF depth for {dur} h</dt>
                <dd>
                  {referenceMm.toFixed(2)} mm{" "}
                  <small>
                    {curveKind === "fit" ? "fitted" : source.climate ? "climate-adjusted" : "published"} curve, {Math.abs(storm.totalMm - referenceMm) <= 0.1 ? "matched to within 0.1 mm" : "NOT matched"}
                  </small>
                </dd>
              </div>
            </dl>
            {Math.abs(sum - storm.totalMm) > 0.005 && <p className="oi-aside mt-2">The {storm.steps.length} blocks add up to {sum.toFixed(2)} mm.</p>}
            {curveKind === "fit" && (
              <p className="oi-aside mt-2">
                Published depth {publishedMm.toFixed(2)} mm: the fitted relation is {((referenceMm / publishedMm - 1) * 100).toFixed(1)} % from it at {dur} h
                {source.fitMeanPctError !== null ? ` (ECCC gives a mean error of ${source.fitMeanPctError} % for this return period)` : ""}.
              </p>
            )}
            {storm.extendedBelowMin && <p className="oi-aside mt-2">Near the peak this Chicago storm needs the curve for durations shorter than the shortest published one ({source.published.minMin} min). The first published slope is carried down there.</p>}
          </Block>

          <Block id="table" label="Rain in each step">
            <Details summary="Rain in each step" hint={`${storm.steps.length} steps`} className="!mt-0">
            <div className="oi-scroll" tabIndex={0} role="region" aria-label="Rain depth in each step of the design storm" style={{ maxHeight: "24rem" }}>
              <table className="oi-table tnum">
                <caption className="sr-only">Design storm: time, depth, intensity and cumulative depth for each step</caption>
                <thead>
                  <tr>
                    <th scope="col">Time</th>
                    <th scope="col">Depth (mm)</th>
                    <th scope="col">Intensity (mm/h)</th>
                    <th scope="col">Total so far (mm)</th>
                  </tr>
                </thead>
                <tbody>
                  {storm.steps.map((s) => (
                    <tr key={s.index}>
                      <th scope="row">{hm(s.startMin)} to {hm(s.endMin)}</th>
                      <td className={s.index === storm.peakStep.index ? "is-focus" : undefined}>{s.depthMm.toFixed(2)}</td>
                      <td>{s.intensityMmH.toFixed(1)}</td>
                      <td>{s.cumMm.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </Details>
          </Block>

          <Block id="export" title="Download">
            <div className="flex flex-wrap gap-2">
              <button type="button" className="oi-btn oi-btn-primary" onClick={() => download(files.fileName(storm, ctx, "dat"), files.swmmDat(storm, ctx), "text/plain;charset=utf-8")}>
                <Download size={14} aria-hidden /> SWMM file (.dat)
              </button>
              <button type="button" className="oi-btn" onClick={() => download(files.fileName(storm, ctx, "csv"), files.csv(storm, ctx))}>
                <Download size={14} aria-hidden /> CSV
              </button>
              <button type="button" className="oi-btn" onClick={() => download(files.fileName(storm, ctx, "json"), files.json(storm, ctx), "application/json;charset=utf-8")}>
                <Download size={14} aria-hidden /> JSON
              </button>
            </div>
            <Details summary="SWMM rain gauge setup" defaultOpen>
              <dl className="oi-kv">
                <div>
                  <dt>Rain format</dt>
                  <dd>VOLUME</dd>
                </div>
                <div>
                  <dt>Interval</dt>
                  <dd className="tnum">{hm(step)}</dd>
                </div>
                <div>
                  <dt>Data source</dt>
                  <dd>FILE</dd>
                </div>
                <div>
                  <dt>Station ID</dt>
                  <dd>
                    <span className="tnum">{gauge}</span> <CopyButton text={gauge} label="Copy the SWMM station ID" />
                  </dd>
                </div>
                <div>
                  <dt>Rain units</dt>
                  <dd>MM</dd>
                </div>
              </dl>
              <p className="oi-aside mt-2">
                Start the simulation at <span className="tnum">{startText}</span>.
              </p>
            </Details>
          </Block>
        </>
      )}

      <Block id="methods" label="How it's built">
        <Details summary="How it's built" className="!mt-0">
          <div className="oi-prose">
            <p>
              <strong>Chicago (Keifer and Chu, 1957).</strong> The storm is split at the peak, which sits at r times the duration from the start. Rain before the peak is the IDF curve read backwards from the peak with every duration stretched by 1/r; after the peak it is read forwards, stretched by 1/(1 - r). Each block is a difference of cumulative depths, so the blocks add up to the IDF depth for the whole duration.
            </p>
            <p>
              <strong>Alternating block.</strong> The IDF depth for each multiple of the step is taken from the curve, the differences are the blocks, and the blocks are arranged with the largest in the middle, the next to its right, the next to its left, and so on outward. The largest block is the IDF depth for one step.
            </p>
            {curveKind === "published" && <p>Between published durations the curve is joined in log-log, so it passes exactly through every published depth. Nothing is refitted.</p>}
            <p className="oi-aside">
              References: {KEIFER_CHU.full}{" "}
              <a className="oi-link" href={KEIFER_CHU.url} target="_blank" rel="noreferrer">
                {KEIFER_CHU.url}
              </a>{" "}
              {CHOW.full}
            </p>
            <p>
              <strong>Not offered.</strong> NRCS Type IA/II and AES (Hogg 1980) storms. Their time tables are not published in a form that can be cited. See <Link className="oi-link" href="/about#storms">About</Link>.
            </p>
          </div>
        </Details>
      </Block>

      <section aria-label="Related" className="oi-block">
        <div className="oi-chip-row !mt-0">
          {kind === "eccc" && (
            <a className="oi-chip" href={stormwatchIdfUrl({ lat: load.state === "ok" ? load.value.station.lat : null, lon: load.state === "ok" ? load.value.station.lon : null, station: stationId })}>
              This station in Stormwatch
            </a>
          )}
          <a className="oi-chip" href={stormwatchBuilderUrl(stationId)}>
            Compare with real storms
          </a>
        </div>
      </section>
    </div>
  );
}
