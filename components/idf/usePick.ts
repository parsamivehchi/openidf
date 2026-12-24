"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

/**
 * The duration and return period a station page reads, kept in its address (?min=<minutes>&rp=<years>,
 * left out at 1 h and 100 years) so a shared link carries the reading. The address is written once the
 * hand settles: browsers limit how often it may change.
 */
export function usePick(minutes: number[], periods: number[]): [{ d: number; k: number }, (p: { d: number; k: number }) => void] {
  const sp = useSearchParams();
  const [picked, setPicked] = useState<{ d: number; k: number } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const from = (list: number[], key: string, usual: number) => {
    const i = list.indexOf(Number(sp.get(key)));
    return i >= 0 ? i : Math.max(0, list.indexOf(usual));
  };
  const pick = picked ?? { d: from(minutes, "min", 60), k: from(periods, "rp", 100) };
  const set = useCallback(
    (p: { d: number; k: number }) => {
      setPicked(p);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        const url = new URL(window.location.href);
        if (minutes[p.d] === 60) url.searchParams.delete("min");
        else url.searchParams.set("min", String(minutes[p.d]));
        if (periods[p.k] === 100) url.searchParams.delete("rp");
        else url.searchParams.set("rp", String(periods[p.k]));
        window.history.replaceState(null, "", `${url.pathname}${url.search}`);
      }, 350);
    },
    [minutes, periods],
  );
  return [pick, set];
}
