// The worked example /design-storm opens on: one real ECCC station, as published. It is the same byte
// copy the home page draws (data/home), so the example is in the page from the first byte and needs
// no request. Changing the data release means replacing that file; tests compare it with the fixture.
import file from "../../data/home/eccc-1108380.json" with { type: "json" };
import type { IdfMeta, IdfStation, IdfStationFile } from "../idf/types.ts";

const { station, ...meta } = file as unknown as IdfStationFile;

export const EXAMPLE: { station: IdfStation; meta: IdfMeta } = { station, meta };
