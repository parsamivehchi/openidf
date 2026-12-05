// Share pictures: pieces every builder uses. Plain module.
import { clean } from "../format.ts";
import { GHD_CITATION, DELTA_SOURCE, HORIZON_YEARS, IDF_SOURCE, type Horizon, type Scenario } from "../../ghd/ghd-idf.ts";
import type { IdfMeta } from "../../idf/types.ts";
import { BUILD, ECCC_LICENCE } from "../../suite.ts";

/** The ECCC source line: the agency, the data set and its version. The archive file and the licence text are on the page. */
export function ecccSourceLine(meta: IdfMeta): string {
  return clean(`Source: Environment and Climate Change Canada, Engineering Climate Datasets, rainfall IDF data, version ${meta.version}, released ${meta.released}.`);
}

/** The ECCC licence, as one short line (the attribution statement the licence asks for, without the address). */
export const ECCC_LICENCE_LINE = `Contains information licensed under the ${ECCC_LICENCE.name}.`;

/** The GHD source line: the citation exactly as the Metro Vancouver page prints it, then the data files it read. */
export function ghdSourceLine(withDeltas: boolean): string {
  const parts = [`Source: ${GHD_CITATION}`, `IDF values: ${IDF_SOURCE.description} (${IDF_SOURCE.pages}).`];
  if (withDeltas) parts.push(`Climate multipliers: ${DELTA_SOURCE.description} (${DELTA_SOURCE.pages}).`);
  return clean(parts.join(" "));
}

export const ghdVersionLine = (): string => `GHD (2025) data files as shipped in OpenIDF build ${BUILD}`;

export function climateText(scen: Scenario | null, hor: Horizon): string {
  return scen ? `${scen} scenario, ${hor === "midterm" ? "mid-term" : "long-term"} (${HORIZON_YEARS[hor]})` : "current climate";
}
