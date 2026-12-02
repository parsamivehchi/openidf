"use client";

// Loads the IDF index once and station files on demand, from Stormwatch's published data. Every
// failure is kept as a failure (a data gap on screen), never turned into empty data.

import { useCallback, useEffect, useState } from "react";
import { fetchIndex, fetchStation, readIndex } from "@/lib/idf/data";
import type { IdfIndexFile, IdfMeta, IdfStation, IdfStationSummary } from "@/lib/idf/types";

export type Load<T> = { state: "loading" } | { state: "error"; message: string } | { state: "ok"; value: T };

type IndexValue = { stations: IdfStationSummary[]; meta: IdfIndexFile };
let indexPromise: Promise<IndexValue> | null = null;
const stationCache = new Map<string, { station: IdfStation; meta: IdfMeta }>();

function loadIndex(): Promise<IndexValue> {
  indexPromise ??= fetchIndex().then((f) => ({ stations: readIndex(f), meta: f }));
  indexPromise.catch(() => {
    indexPromise = null;
  });
  return indexPromise;
}

const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

export function useIdfIndex(): { load: Load<IndexValue>; retry: () => void } {
  const [load, setLoad] = useState<Load<IndexValue>>({ state: "loading" });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    loadIndex().then(
      (value) => live && setLoad({ state: "ok", value }),
      (e: unknown) => live && setLoad({ state: "error", message: message(e, "The station list did not load.") }),
    );
    return () => {
      live = false;
    };
  }, [n]);
  const retry = useCallback(() => {
    setLoad({ state: "loading" });
    setN((x) => x + 1);
  }, []);
  return { load, retry };
}

export function useIdfStation(id: string | null): { load: Load<{ station: IdfStation; meta: IdfMeta }>; retry: () => void } {
  const [state, setState] = useState<{ id: string | null; load: Load<{ station: IdfStation; meta: IdfMeta }> }>({ id: null, load: { state: "loading" } });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!id) return;
    let live = true;
    if (stationCache.has(id)) return;
    fetchStation(id).then(
      (f) => {
        const { station, ...meta } = f;
        const value = { station, meta };
        stationCache.set(id, value);
        if (live) setState({ id, load: { state: "ok", value } });
      },
      (e: unknown) => live && setState({ id, load: { state: "error", message: message(e, "The station file did not load.") } }),
    );
    return () => {
      live = false;
    };
  }, [id, n]);
  const retry = useCallback(() => {
    setState({ id, load: { state: "loading" } });
    setN((x) => x + 1);
  }, [id]);
  if (!id) return { load: { state: "loading" }, retry };
  const hit = stationCache.get(id);
  if (hit) return { load: { state: "ok", value: hit }, retry };
  return { load: state.id === id ? state.load : { state: "loading" }, retry };
}
