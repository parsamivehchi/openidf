"use client";

// NOAA Atlas 14 for the chosen place, when it is in the United States. ECCC stations cover Canada
// only, so a click in the US used to list Canadian stations hundreds of kilometres away with no
// word about the US source. NOAA's answer is a point estimate on its grid (not a gauge), read from
// the app's own route (NOAA sends no CORS header). Washington and Oregon have no NOAA Atlas 14
// estimate: there the block says so and the Canadian stations stay below with their distance.

import { useEffect, useState } from "react";
import { Block, Gap, ValueTable, durationLabel, endSentence } from "@/components/ui";
import { Details } from "@/components/Disclosure";
import { api } from "@/lib/base";
import { inNoaaGap, intensityMmH, pfdsPageUrl, pfdsPoint, type NoaaPfAnswer } from "@/lib/noaa/pf";
import { NOT_DESIGN_VALUE } from "@/lib/suite";

/** Durations and return periods shown on the page: the ECCC set, so the two tables read alike. */
const SHOW_DURATIONS = 10; // 5 min to 24 h
const SHOW_YEARS = [2, 5, 10, 25, 50, 100];

export type NoaaLoad = { state: "idle" } | { state: "loading" } | { state: "ok"; value: NoaaPfAnswer } | { state: "error"; message: string };

export function useNoaaPoint(at: { lat: number; lon: number } | null): { load: NoaaLoad; retry: () => void } {
  const p = at ? pfdsPoint(at.lat, at.lon) : null;
  const key = p ? `${p.lat.toFixed(2)},${p.lon.toFixed(2)}` : null;
  const [attempt, setAttempt] = useState(0);
  const [res, setRes] = useState<{ key: string; load: NoaaLoad } | null>(null);

  useEffect(() => {
    if (!key) return;
    const ctl = new AbortController();
    const [lat, lon] = key.split(",");
    fetch(api(`/api/noaa-pf?lat=${lat}&lon=${lon}`), { signal: ctl.signal })
      .then(async (r) => {
        const body = (await r.json().catch(() => null)) as (NoaaPfAnswer & { error?: string }) | null;
        if (!r.ok || !body || !body.point) throw new Error(body?.error ?? `the app answered ${r.status}`);
        setRes({ key, load: { state: "ok", value: body } });
      })
      .catch((e: unknown) => {
        if (ctl.signal.aborted) return;
        setRes({ key, load: { state: "error", message: e instanceof Error ? e.message : String(e) } });
      });
    return () => ctl.abort();
  }, [key, attempt]);

  const load: NoaaLoad = !key ? { state: "idle" } : res && res.key === key ? res.load : { state: "loading" };
  return { load, retry: () => setAttempt((a) => a + 1) };
}

/** True when the block has something worth showing for this place (so Canadian places stay quiet). */
export function noaaShown(load: NoaaLoad, at: { lat: number; lon: number } | null): boolean {
  if (!at) return false;
  if (load.state === "ok") return load.value.point.covered || inNoaaGap(at.lat, at.lon);
  if (load.state === "error") return at.lat < 49 && at.lon < -66;
  return false;
}

export function NoaaPoint({ load, retry, at }: { load: NoaaLoad; retry: () => void; at: { lat: number; lon: number } }) {
  if (!noaaShown(load, at)) return null;
  const page = pfdsPageUrl(pfdsPoint(at.lat, at.lon) ?? at);

  if (load.state === "error") {
    return (
      <Block id="noaa" title="NOAA Atlas 14 at this place">
        <Gap action={{ label: "Try again", onClick: retry }}>NOAA did not answer: {endSentence(load.message)} Nothing is shown in its place.</Gap>
      </Block>
    );
  }
  if (load.state !== "ok") return null;
  const { point, source, fetchedAt } = load.value;

  if (!point.covered) {
    return (
      <Block id="noaa" title="NOAA Atlas 14 at this place" aside="United States">
        <p className="text-sm">
          NOAA Atlas 14 has no estimate for this place. NOAA&apos;s answer: &quot;{point.reason.replace(/^Error [\d.]+:\s*/, "")}&quot;. Washington and Oregon are outside every NOAA Atlas 14 volume.
        </p>
        <p className="oi-aside mt-2">
          The nearest ECCC stations below are in Canada; their distance says how far they are from your place.{" "}
          <a className="oi-link" href={page} target="_blank" rel="noreferrer">
            NOAA&apos;s map
          </a>
        </p>
      </Block>
    );
  }

  const durations = point.durationsMin.slice(0, SHOW_DURATIONS);
  const cols = SHOW_YEARS.map((y) => point.returnYears.indexOf(y));
  const intensity = durations.map((d, i) => cols.map((c) => (c < 0 ? null : intensityMmH(point.depthMm[i]?.[c] ?? null, d))));
  const depth = durations.map((_, i) => cols.map((c) => (c < 0 ? null : (point.depthMm[i]?.[c] ?? null))));
  const fetched = new Date(fetchedAt);

  return (
    <Block id="noaa" title="NOAA Atlas 14 at this place" aside={`${point.atlas}, ${point.region}`}>
      <p className="oi-aside mb-3">
        A point estimate from NOAA&apos;s grid at <span className="tnum">{point.lat.toFixed(2)}, {point.lon.toFixed(2)}</span>, not a gauge. Annual maximum series like the ECCC files; intensity is NOAA&apos;s depth divided by the duration.
      </p>
      <ValueTable caption="NOAA Atlas 14 rainfall intensity at this place, mm/h" rowLabels={durations.map(durationLabel)} returnPeriods={SHOW_YEARS} values={intensity} decimals={1} />
      <p className="oi-aside mt-1">Intensity in mm/h. {NOT_DESIGN_VALUE}</p>
      <Details summary="Depth in mm, as NOAA publishes it" className="mt-3">
        <ValueTable caption="NOAA Atlas 14 rainfall depth at this place, mm" rowLabels={durations.map(durationLabel)} returnPeriods={SHOW_YEARS} values={depth} decimals={0} />
        <p className="oi-aside mt-1">Whole millimetres, as published. NOAA also gives 90% bounds, the partial duration series and 200 to 1000 year values on its own page.</p>
      </Details>
      <p className="oi-aside mt-3">
        Source: {source.agency}, {source.name} ({point.atlas}).{" "}
        <a className="oi-link" href={page} target="_blank" rel="noreferrer">
          This place on NOAA&apos;s site
        </a>
        . Read <time dateTime={fetchedAt}>{Number.isNaN(fetched.getTime()) ? fetchedAt : fetched.toISOString().slice(0, 10)}</time>.
      </p>
    </Block>
  );
}
