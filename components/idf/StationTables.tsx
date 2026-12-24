// A station's published tables. No browser code here: the server draws them into the page's HTML and
// the browser draws the same ones from the same record (lib/idf/table.ts makes every cell).
import { Block, Gap, ValueTable } from "@/components/ui";
import { Details } from "@/components/Disclosure";
import { hasValues } from "@/lib/idf/table";
import { KNOWN_ECCC_DISCREPANCIES, type IdfMeta, type IdfStation } from "@/lib/idf/types";
import { NOT_DESIGN_VALUE } from "@/lib/suite";

export type TableMetric = "intensity" | "depth";

const TITLES: Record<TableMetric, { title: string; caption: string }> = {
  intensity: { title: "Rainfall intensity (mm/h)", caption: "rainfall intensity in millimetres per hour by duration and return period" },
  depth: { title: "Rainfall depth (mm)", caption: "rainfall depth in millimetres by duration and return period" },
};

/** Both tables, the one the chart shows first. */
export function StationTables({ station: st, meta, first, pick }: { station: IdfStation; meta: IdfMeta; first: TableMetric; /** The value the page's readout shows. */ pick?: { d: number; k: number } }) {
  const order: TableMetric[] = first === "depth" ? ["depth", "intensity"] : ["intensity", "depth"];
  const withYears = [{ head: "Years", name: "Years of record", cells: st.years.map((y) => (y === null ? "n/a" : String(y))) }];
  const note = KNOWN_ECCC_DISCREPANCIES[st.id];
  return (
    <>
      {order.map((metric) => {
        const values = metric === "depth" ? st.depth : st.rate;
        const gaps = values.some((row) => row === null || row.includes(null));
        return (
          <Block key={metric} id={metric} title={TITLES[metric].title}>
            {hasValues(values) ? (
              <ValueTable caption={`${st.name} ${TITLES[metric].caption}`} rowLabels={meta.durations} returnPeriods={meta.returnPeriods} values={values} decimals={1} extraCols={withYears} focusRow={pick?.d} focusRp={pick ? meta.returnPeriods[pick.k] : null} />
            ) : (
              <Gap>ECCC publishes no {metric} values for this station.</Gap>
            )}
            <p className="oi-aside mt-2 tnum">
              ECCC version {meta.version}, released {meta.released}.{gaps ? " n/a: not published." : ""} {NOT_DESIGN_VALUE}
            </p>
            {metric === "intensity" && (
              <Details summary="95% confidence (± mm/h)">
                <ValueTable caption={`${st.name} 95 percent confidence half-width of intensity in millimetres per hour`} rowLabels={meta.durations} returnPeriods={meta.returnPeriods} values={st.ci} decimals={1} />
              </Details>
            )}
          </Block>
        );
      })}
      {(st.warnings.length > 0 || note) && (
        <div className="mt-2">
          {st.warnings.length > 0 && <p className="oi-aside">ECCC lists {st.warnings.length} annual maxima in this record that exceed the 100 year amount for their duration.</p>}
          {note && <p className="oi-aside mt-2">{note}</p>}
        </div>
      )}
    </>
  );
}
