import type { ReactNode } from "react";
import { ScrollEdge } from "@/components/ScrollEdge";
import { durationLabel } from "@/lib/compare";
import { num } from "@/lib/num";
import { tableCells } from "@/lib/idf/table";
import { aepLabelFor } from "@/lib/ghd/ghd-idf";
import { NOT_DESIGN_SHORT, NOT_DESIGN_VALUE } from "@/lib/suite";

/** Page title, the "Not a design value" badge beside it, and one short line under it. */
export function PageHead({ title, lede, tag, action }: { title: ReactNode; lede?: ReactNode; tag?: ReactNode; /** One primary action, beside the title. */ action?: ReactNode }) {
  return (
    <>
      <div className="oi-head">
        <h1 className="oi-h1">
          {title}
          {tag && <> <span className="tnum font-normal text-muted">{tag}</span></>}
        </h1>
        <span className="oi-badge" title={NOT_DESIGN_VALUE}>
          <span className="sr-only">{NOT_DESIGN_VALUE} </span>
          <span aria-hidden>{NOT_DESIGN_SHORT}</span>
        </span>
        {action && <div className="oi-head-action">{action}</div>}
      </div>
      {lede && <p className="oi-lede">{lede}</p>}
    </>
  );
}

export function Block({ id, title, aside, label, plain, children }: { id: string; title?: ReactNode; aside?: ReactNode; /** Spoken name when the block has no visible title. */ label?: string; /** A plain row, not a card, while its one section is closed. */ plain?: boolean; children: ReactNode }) {
  return (
    <section aria-labelledby={title ? id : undefined} aria-label={title ? undefined : label} className={plain ? "oi-block oi-plain" : "oi-block"}>
      {(title || aside) && (
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          {title && (
            <h2 id={id} className="oi-block-title !mb-0">
              {title}
            </h2>
          )}
          {aside && <div className="oi-aside">{aside}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/** "100 y (1% AEP)" when the return period has an annual exceedance probability on record, else "100 y". Every return period list uses this one. */
export function rpLabel(years: number): string {
  const aep = aepLabelFor(years);
  return aep ? `${years} y (${aep} AEP)` : `${years} y`;
}

/** Options for a return period select, one wording on every page. */
export function rpOptions(years: number[]): { value: string; label: string }[] {
  return years.map((y) => ({ value: String(y), label: rpLabel(y) }));
}

/** Adds a full stop to an error message that has none, so the sentence after it does not run on. */
export function endSentence(msg: string): string {
  const t = msg.trim();
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

/** A missing or failed piece of data, shown as what it is. */
export function Gap({ children, action }: { children: ReactNode; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="oi-gap" role="status">
      <p>{children}</p>
      {action && (
        <button type="button" className="oi-btn mt-2" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}

export { num };

/** Rows are durations, columns return periods. null shows as n/a and is never treated as zero. */
export function ValueTable({
  caption,
  rowLabels,
  returnPeriods,
  values,
  decimals,
  focusRp,
  focusRow,
  extraCols,
}: {
  caption: string;
  rowLabels: string[];
  returnPeriods: number[];
  values: (null | (number | null)[])[];
  decimals: number;
  focusRp?: number | null;
  /** With focusRp: the one value a readout shows. Its row, its column and the cell are marked. */
  focusRow?: number | null;
  /** Extra leading columns (header, one value per row). */
  extraCols?: { head: string; /** Spoken and hover name when the heading is shortened. */ name?: string; cells: ReactNode[] }[];
}) {
  const cells = tableCells(values, rowLabels.length, returnPeriods.length, decimals);
  return (
    <ScrollEdge label={caption}>
      <table className="oi-table tnum">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Duration</th>
            {extraCols?.map((c) => (
              <th key={c.head} scope="col" aria-label={c.name} title={c.name}>
                {c.head}
              </th>
            ))}
            {returnPeriods.map((rp) => (
              <th key={rp} scope="col" className={focusRp === rp ? "is-focus" : undefined}>
                {rp} y
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rowLabels.map((label, i) => (
            <tr key={label}>
              <th scope="row" className={focusRow === i ? "is-focus" : undefined}>
                {label}
              </th>
              {extraCols?.map((c) => (
                <td key={c.head} className={focusRow === i ? "is-focus" : undefined}>
                  {c.cells[i]}
                </td>
              ))}
              {returnPeriods.map((rp, k) => (
                <td key={rp} className={`${focusRow === i && focusRp === rp ? "is-cell" : focusRow === i || focusRp === rp ? "is-focus" : ""} ${(values[i]?.[k] ?? null) === null ? "is-gap" : ""}`}>
                  {cells[i][k]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollEdge>
  );
}

export { durationLabel };

export function download(filename: string, text: string, mime = "text/csv;charset=utf-8"): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
