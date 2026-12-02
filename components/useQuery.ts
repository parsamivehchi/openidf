"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Change query parameters of the current page. A null or empty value removes the parameter. Each
 * choice is a history entry, so Back steps through them; pass { replace: true } for a slider that
 * fires on every tick.
 */
export function useSetParams(): (patch: Record<string, string | null>, opts?: { replace?: boolean }) => void {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const key = sp.toString();
  return useCallback(
    (patch, opts) => {
      const next = new URLSearchParams(key);
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === "") next.delete(k);
        else next.set(k, v);
      }
      const qs = next.toString();
      const url = qs ? `${pathname}?${qs}` : pathname;
      if (opts?.replace) router.replace(url, { scroll: false });
      else router.push(url, { scroll: false });
    },
    [router, pathname, key],
  );
}
