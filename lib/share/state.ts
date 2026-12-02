// The choices in a page's address, read the same way by the page and by the share picture / link
// preview. Plain module. A value that is not one of the allowed ones falls back, exactly as the page does.
import { RETURN_PERIODS, isHorizon, isScenario, isZone, type Horizon, type Metric, type Scenario } from "../ghd/ghd-idf.ts";
import { stationIdOk } from "../idf/data.ts";
import type { MetroChoice } from "./build/metro.ts";
import type { StationView } from "./build/station.ts";

type Get = (k: string) => string | null;

export function parseMetro(get: Get): MetroChoice & { zoneBad: boolean } {
  const zoneRaw = get("zone");
  const zone = isZone(zoneRaw) ? zoneRaw : "1";
  const metric: Metric = get("metric") === "intensity" ? "intensity" : "depth";
  const rpRaw = Number(get("rp"));
  const rp = RETURN_PERIODS.includes(rpRaw) ? rpRaw : null;
  const scenRaw = get("scen");
  const scen: Scenario | null = isScenario(scenRaw) ? scenRaw : null;
  const horRaw = get("hor");
  const hor: Horizon = isHorizon(horRaw) ? horRaw : "midterm";
  return { zone, metric, rp, scen, hor, zoneBad: zoneRaw !== null && !isZone(zoneRaw) };
}

export function parseStationView(get: Get): StationView {
  return get("view") === "depth" ? "depth" : "intensity";
}

export function parseCompare(get: Get): { id: string | null; zone: string; metric: Metric; rp: number | null } {
  const idRaw = get("station");
  const rpRaw = Number(get("rp"));
  return {
    id: idRaw && stationIdOk(idRaw) ? idRaw : null,
    zone: isZone(get("zone")) ? (get("zone") as string) : "1",
    metric: get("metric") === "intensity" ? "intensity" : "depth",
    rp: Number.isFinite(rpRaw) && rpRaw > 0 ? rpRaw : null,
  };
}
