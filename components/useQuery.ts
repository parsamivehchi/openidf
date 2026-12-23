"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Change query parameters of the current page. A null or empty value removes the parameter. Each
 * choice is a history entry, so Back steps through them; pass { replace: true } for a slider that
 * fires on every tick. Pass { local: true } when the page already holds everything the new address
 * shows: the address changes in the browser and the server is not asked again.
 */
export function useSetParams(): (patch: Record<string, string | null>, opts?: { replace?: boolean; local?: boolean }) => void {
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
      // Next follows the History API itself; this one takes the full path, base path included.
      if (opts?.local) window.history[opts.replace ? "replaceState" : "pushState"](null, "", qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
      else if (opts?.replace) router.replace(url, { scroll: false });
      else router.push(url, { scroll: false });
    },
    [router, pathname, key],
  );
}
