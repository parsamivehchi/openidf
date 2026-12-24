"use client";

// One published value, read large: what it is, the number, a companion line, Copy and the two sliders
// that move it. Station and zone pages use the same panel, and a press on a table cell moves it.

import { useEffect, type MouseEvent, type RefObject } from "react";
import { CopyButton } from "@/components/CopyButton";
import { Slider } from "@/components/Slider";
import { durationLabel } from "@/lib/compare";

interface Props {
  id: string;
  minutes: number[];
  returnPeriods: number[];
  d: number;
  k: number;
  /** null = the source publishes no value here. */
  value: number | null;
  decimals: number;
  unit: string;
  companion: string;
  /** The words Copy puts on the clipboard: value, unit, duration, return period, place and version. */
  citation: string;
  onPick: (p: { d: number; k: number }) => void;
}

/** The words under a slider: first, middle and last stop. The middle one only where a stop stands at the centre. */
const ends = (stops: string[]) => (stops.length % 2 ? [stops[0], stops[(stops.length - 1) / 2], stops[stops.length - 1]] : [stops[0], stops[stops.length - 1]]);

export function Reading({ id, minutes, returnPeriods, d, k, value, decimals, unit, companion, citation, onPick }: Props) {
  const dur = durationLabel(minutes[d]);
  const rp = returnPeriods[k];
  const shown = value === null ? "Not published" : value.toFixed(decimals);
  const spoken = `${dur}, ${rp} years: ${value === null ? "not published" : `${shown} ${unit}`}`;
  return (
    <>
      <div className="oi-read">
        <p className="oi-read-what">
          {dur}, {rp} year return period
        </p>
        <div className="oi-read-line">
          <p className="oi-read-value" data-gap={value === null ? "" : undefined}>
            {shown}
            {value !== null && <small>{unit}</small>}
          </p>
          <CopyButton text={citation} label={`Copy ${spoken}, with its source`} disabled={value === null} />
        </div>
        <p className="oi-read-what">{companion}</p>
      </div>
      <div className="oi-group">
        <Slider id={`${id}-d`} name="Duration" max={minutes.length - 1} value={d} text={dur} spoken={spoken} ticks={ends(minutes.map(durationLabel))} onChange={(v) => onPick({ d: v, k })} />
        <Slider id={`${id}-k`} name="Return period" max={returnPeriods.length - 1} value={k} text={`${rp} years`} spoken={spoken} ticks={ends(returnPeriods.map((y) => `${y} y`))} onChange={(v) => onPick({ d, k: v })} />
      </div>
    </>
  );
}

/** Columns before the first return period: the duration, and on some tables years or a mean. */
const leadColumns = (table: HTMLTableElement, periods: number) => (table.tHead?.rows[0].cells.length ?? periods) - periods;

/**
 * A press on a cell of one of the named tables (not one inside a closed section) gives its duration and
 * return period. The sliders are the keyboard's way to the same choice.
 */
export function cellPick(e: MouseEvent, ids: string[], periods: number): { d: number; k: number } | null {
  const cell = (e.target as Element).closest("td");
  const table = cell?.closest("table");
  if (!cell || !table || cell.closest("details") || !ids.includes(cell.closest("section")?.getAttribute("aria-labelledby") ?? "")) return null;
  // Text being selected to copy is not a press.
  if (window.getSelection()?.toString()) return null;
  const k = cell.cellIndex - leadColumns(table, periods);
  const row = cell.parentElement as HTMLTableRowElement;
  return k < 0 ? null : { d: row.sectionRowIndex, k };
}

/** On a narrow screen, slides each named table sideways until the marked column is in view. The page itself never moves. */
export function useMarkedColumn(root: RefObject<HTMLElement | null>, ids: string[], periods: number, k: number, ready: unknown) {
  const key = ids.join(" ");
  useEffect(() => {
    for (const id of key.split(" ")) {
      const box = root.current?.querySelector(`section[aria-labelledby="${id}"]`)?.querySelector<HTMLElement>(".oi-scroll");
      const table = box?.querySelector("table");
      if (!box || !table) continue;
      const heads = table.tHead!.rows[0].cells;
      const th = heads[leadColumns(table, periods) + k];
      if (!th) continue;
      const stuck = heads[0].offsetWidth;
      // Clear of the shade on the right edge, so the marked ring shows whole.
      const right = th.offsetLeft + th.offsetWidth + 28;
      if (right > box.scrollLeft + box.clientWidth) box.scrollLeft = right - box.clientWidth;
      else if (th.offsetLeft - stuck < box.scrollLeft) box.scrollLeft = th.offsetLeft - stuck;
    }
  }, [root, key, periods, k, ready]);
}
